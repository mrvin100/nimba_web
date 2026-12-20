//! The encrypted link between the laptops.
//!
//! The server laptop holds a self-signed certificate created on its first start.
//! Its SHA-256 fingerprint identifies it: a poste is paired once by comparing the
//! short code both screens show, then talks to that certificate only, whatever
//! its address on the Wi-Fi. Everything between laptops goes through TLS 1.3.
//!
//! - On the server, the gateway accepts TLS on the Wi-Fi and forwards to the web
//!   app, which itself listens on this laptop only.
//! - On a poste, the tunnel listens on this laptop only and forwards each
//!   connection over TLS to the server, refusing any other certificate.

use rustls::client::danger::{HandshakeSignatureValid, ServerCertVerified, ServerCertVerifier};
use rustls::crypto::{ring, verify_tls12_signature, verify_tls13_signature, CryptoProvider};
use rustls::pki_types::{CertificateDer, PrivateKeyDer, PrivatePkcs8KeyDer, ServerName, UnixTime};
use rustls::{ClientConfig, DigitallySignedStruct, ServerConfig, SignatureScheme};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::net::SocketAddr;
use std::sync::Arc;
use std::time::Duration;
use tokio::io::copy_bidirectional;
use tokio::net::{TcpListener, TcpStream};
use tokio_rustls::{TlsAcceptor, TlsConnector};

/// The server's certificate and key, kept in its data folder and in its backups.
#[derive(Clone, Serialize, Deserialize)]
pub struct Identity {
    pub cert_der: Vec<u8>,
    pub key_der: Vec<u8>,
}

impl Identity {
    pub fn generate(name: &str) -> Result<Self, String> {
        let mut params = rcgen::CertificateParams::new(vec!["nimba.local".to_owned()])
            .map_err(|error| error.to_string())?;
        params
            .distinguished_name
            .push(rcgen::DnType::CommonName, format!("Nimba {name}"));
        params.not_before = rcgen::date_time_ymd(2025, 1, 1);
        params.not_after = rcgen::date_time_ymd(2125, 1, 1);
        let key = rcgen::KeyPair::generate().map_err(|error| error.to_string())?;
        let cert = params
            .self_signed(&key)
            .map_err(|error| error.to_string())?;
        Ok(Self {
            cert_der: cert.der().to_vec(),
            key_der: key.serialize_der(),
        })
    }

    pub fn fingerprint(&self) -> String {
        fingerprint(&self.cert_der)
    }
}

pub fn fingerprint(cert_der: &[u8]) -> String {
    hex::encode(Sha256::digest(cert_der))
}

/// The code shown on both screens when pairing: the fingerprint's start, « 3F9A-07C2 ».
pub fn pairing_code(fingerprint: &str) -> String {
    let upper = fingerprint.to_uppercase();
    format!("{}-{}", &upper[0..4], &upper[4..8])
}

// ring builds on Windows without extra tools (no NASM/CMake), which keeps the
// installer's build simple; the link still uses TLS 1.3 only.
#[allow(deprecated)]
fn provider() -> Arc<CryptoProvider> {
    Arc::new(ring::default_provider())
}

/// Accepts TLS on every network interface at `public` and forwards to `local`.
pub async fn run_gateway(
    identity: Identity,
    public: SocketAddr,
    local: SocketAddr,
) -> Result<(), String> {
    let config = ServerConfig::builder_with_provider(provider())
        .with_protocol_versions(&[&rustls::version::TLS13])
        .map_err(|error| error.to_string())?
        .with_no_client_auth()
        .with_single_cert(
            vec![CertificateDer::from(identity.cert_der.clone())],
            PrivateKeyDer::Pkcs8(PrivatePkcs8KeyDer::from(identity.key_der.clone())),
        )
        .map_err(|error| error.to_string())?;
    let acceptor = TlsAcceptor::from(Arc::new(config));
    let listener = TcpListener::bind(public)
        .await
        .map_err(|error| format!("Port {public} indisponible : {error}"))?;
    loop {
        let Ok((socket, _)) = listener.accept().await else {
            continue;
        };
        let acceptor = acceptor.clone();
        tokio::spawn(async move {
            let Ok(mut tls) = acceptor.accept(socket).await else {
                return;
            };
            if let Ok(mut upstream) = TcpStream::connect(local).await {
                let _ = copy_bidirectional(&mut tls, &mut upstream).await;
            }
        });
    }
}

/// Accepts only the certificate whose fingerprint was paired.
#[derive(Debug)]
struct PinnedCertificate {
    fingerprint: String,
    provider: Arc<CryptoProvider>,
}

impl ServerCertVerifier for PinnedCertificate {
    fn verify_server_cert(
        &self,
        end_entity: &CertificateDer<'_>,
        _intermediates: &[CertificateDer<'_>],
        _server_name: &ServerName<'_>,
        _ocsp_response: &[u8],
        _now: UnixTime,
    ) -> Result<ServerCertVerified, rustls::Error> {
        if fingerprint(end_entity.as_ref()) == self.fingerprint {
            Ok(ServerCertVerified::assertion())
        } else {
            Err(rustls::Error::General("certificat inattendu".into()))
        }
    }

    fn verify_tls12_signature(
        &self,
        message: &[u8],
        cert: &CertificateDer<'_>,
        dss: &DigitallySignedStruct,
    ) -> Result<HandshakeSignatureValid, rustls::Error> {
        verify_tls12_signature(
            message,
            cert,
            dss,
            &self.provider.signature_verification_algorithms,
        )
    }

    fn verify_tls13_signature(
        &self,
        message: &[u8],
        cert: &CertificateDer<'_>,
        dss: &DigitallySignedStruct,
    ) -> Result<HandshakeSignatureValid, rustls::Error> {
        verify_tls13_signature(
            message,
            cert,
            dss,
            &self.provider.signature_verification_algorithms,
        )
    }

    fn supported_verify_schemes(&self) -> Vec<SignatureScheme> {
        self.provider
            .signature_verification_algorithms
            .supported_schemes()
    }
}

/// Records the certificate a server presents, so the user can compare its code.
#[derive(Debug)]
struct Observe {
    seen: std::sync::Mutex<Option<String>>,
    provider: Arc<CryptoProvider>,
}

impl ServerCertVerifier for Observe {
    fn verify_server_cert(
        &self,
        end_entity: &CertificateDer<'_>,
        _intermediates: &[CertificateDer<'_>],
        _server_name: &ServerName<'_>,
        _ocsp_response: &[u8],
        _now: UnixTime,
    ) -> Result<ServerCertVerified, rustls::Error> {
        *self.seen.lock().unwrap() = Some(fingerprint(end_entity.as_ref()));
        // Stop right after reading the certificate: nothing is exchanged with an
        // unpaired server.
        Err(rustls::Error::General("observation seulement".into()))
    }

    fn verify_tls12_signature(
        &self,
        message: &[u8],
        cert: &CertificateDer<'_>,
        dss: &DigitallySignedStruct,
    ) -> Result<HandshakeSignatureValid, rustls::Error> {
        verify_tls12_signature(
            message,
            cert,
            dss,
            &self.provider.signature_verification_algorithms,
        )
    }

    fn verify_tls13_signature(
        &self,
        message: &[u8],
        cert: &CertificateDer<'_>,
        dss: &DigitallySignedStruct,
    ) -> Result<HandshakeSignatureValid, rustls::Error> {
        verify_tls13_signature(
            message,
            cert,
            dss,
            &self.provider.signature_verification_algorithms,
        )
    }

    fn supported_verify_schemes(&self) -> Vec<SignatureScheme> {
        self.provider
            .signature_verification_algorithms
            .supported_schemes()
    }
}

fn client_config(verifier: Arc<dyn ServerCertVerifier>) -> Result<ClientConfig, String> {
    Ok(ClientConfig::builder_with_provider(provider())
        .with_protocol_versions(&[&rustls::version::TLS13])
        .map_err(|error| error.to_string())?
        .dangerous()
        .with_custom_certificate_verifier(verifier)
        .with_no_client_auth())
}

fn server_name() -> ServerName<'static> {
    ServerName::try_from("nimba.local").expect("valid name")
}

/// Reads the fingerprint of the certificate a server at `address` presents.
pub async fn observe(address: &str) -> Result<String, String> {
    let observer = Arc::new(Observe {
        seen: std::sync::Mutex::new(None),
        provider: provider(),
    });
    let connector = TlsConnector::from(Arc::new(client_config(observer.clone())?));
    let socket = tokio::time::timeout(Duration::from_secs(5), TcpStream::connect(address))
        .await
        .map_err(|_| "Le serveur ne répond pas.".to_owned())?
        .map_err(|error| format!("Connexion impossible : {error}"))?;
    let _ = connector.connect(server_name(), socket).await;
    let seen = observer.seen.lock().unwrap().clone();
    seen.ok_or_else(|| "Ce n’est pas un serveur Nimba.".to_owned())
}

/// Opens one TLS connection to the paired server at `address`.
pub async fn connect(
    address: &str,
    fingerprint: &str,
) -> Result<tokio_rustls::client::TlsStream<TcpStream>, String> {
    let verifier = Arc::new(PinnedCertificate {
        fingerprint: fingerprint.to_owned(),
        provider: provider(),
    });
    let connector = TlsConnector::from(Arc::new(client_config(verifier)?));
    let socket = tokio::time::timeout(Duration::from_secs(5), TcpStream::connect(address))
        .await
        .map_err(|_| "Le serveur ne répond pas.".to_owned())?
        .map_err(|error| format!("Connexion impossible : {error}"))?;
    connector
        .connect(server_name(), socket)
        .await
        .map_err(|error| format!("Liaison refusée : {error}"))
}

/// Listens on this laptop only and forwards each connection to the paired
/// server; `address` answers where the server is now (it can move on the Wi-Fi).
pub async fn run_tunnel<F, Fut>(
    local: SocketAddr,
    fingerprint: String,
    address: F,
) -> Result<(), String>
where
    F: Fn() -> Fut + Send + Sync + 'static,
    Fut: std::future::Future<Output = Option<String>> + Send,
{
    let listener = TcpListener::bind(local)
        .await
        .map_err(|error| format!("Port {local} indisponible : {error}"))?;
    let address = Arc::new(address);
    loop {
        let Ok((mut socket, _)) = listener.accept().await else {
            continue;
        };
        let fingerprint = fingerprint.clone();
        let address = address.clone();
        tokio::spawn(async move {
            let Some(target) = address().await else {
                return;
            };
            if let Ok(mut upstream) = connect(&target, &fingerprint).await {
                let _ = copy_bidirectional(&mut socket, &mut upstream).await;
            }
        });
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn a_poste_reaches_the_paired_server_only() {
        // A plain TCP service stands in for the web app behind the gateway.
        let app = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let app_address = app.local_addr().unwrap();
        tokio::spawn(async move {
            while let Ok((mut socket, _)) = app.accept().await {
                tokio::spawn(async move {
                    use tokio::io::{AsyncReadExt, AsyncWriteExt};
                    let mut buffer = [0u8; 5];
                    if socket.read_exact(&mut buffer).await.is_ok() {
                        let _ = socket.write_all(b"pong!").await;
                    }
                });
            }
        });

        let identity = Identity::generate("Test").unwrap();
        let gateway_listener = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
        let gateway = gateway_listener.local_addr().unwrap();
        drop(gateway_listener);
        tokio::spawn(run_gateway(identity.clone(), gateway, app_address));
        tokio::time::sleep(Duration::from_millis(200)).await;

        let address = gateway.to_string();
        assert_eq!(observe(&address).await.unwrap(), identity.fingerprint());

        let mut stream = connect(&address, &identity.fingerprint()).await.unwrap();
        use tokio::io::{AsyncReadExt, AsyncWriteExt};
        stream.write_all(b"ping!").await.unwrap();
        let mut answer = [0u8; 5];
        stream.read_exact(&mut answer).await.unwrap();
        assert_eq!(&answer, b"pong!");

        let other = Identity::generate("Autre").unwrap();
        assert!(connect(&address, &other.fingerprint()).await.is_err());
        assert_eq!(pairing_code(&identity.fingerprint()).len(), 9);
    }
}
