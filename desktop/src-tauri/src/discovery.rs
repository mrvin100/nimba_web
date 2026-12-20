//! Finding the server on the shared Wi-Fi, without typing an address.
//!
//! The server announces itself by mDNS (`_nimba._tcp`) with its name and the
//! fingerprint of its certificate; postes listen for that announcement. Some
//! hotspots block it between devices: a poste can then pair by typing the
//! address the server shows.

use mdns_sd::{ServiceDaemon, ServiceEvent, ServiceInfo};
use serde::Serialize;
use std::collections::HashMap;
use std::time::{Duration, Instant};

const SERVICE: &str = "_nimba._tcp.local.";

/// A server heard on the network.
#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Found {
    pub name: String,
    pub fingerprint: String,
    pub code: String,
    pub addresses: Vec<String>,
}

/// Announces this server; the returned daemon must stay alive while it serves.
pub fn announce(name: &str, fingerprint: &str, port: u16) -> Result<ServiceDaemon, String> {
    let daemon = ServiceDaemon::new().map_err(|error| error.to_string())?;
    let instance = format!("{name}-{}", &fingerprint[..8]);
    let host = format!("nimba-{}.local.", &fingerprint[..8]);
    let properties = [("name", name), ("fp", fingerprint)];
    let info = ServiceInfo::new(SERVICE, &instance, &host, "", port, &properties[..])
        .map_err(|error| error.to_string())?
        .enable_addr_auto();
    daemon.register(info).map_err(|error| error.to_string())?;
    Ok(daemon)
}

/// Listens for servers for `wait`, then returns those heard, one per certificate.
pub fn browse(wait: Duration) -> Result<Vec<Found>, String> {
    let daemon = ServiceDaemon::new().map_err(|error| error.to_string())?;
    let receiver = daemon.browse(SERVICE).map_err(|error| error.to_string())?;
    let deadline = Instant::now() + wait;
    let mut found: HashMap<String, Found> = HashMap::new();
    while let Some(left) = deadline.checked_duration_since(Instant::now()) {
        let Ok(event) = receiver.recv_timeout(left) else {
            break;
        };
        if let ServiceEvent::ServiceResolved(info) = event {
            let Some(fingerprint) = info.get_property_val_str("fp").map(str::to_owned) else {
                continue;
            };
            if fingerprint.len() < 8 {
                continue;
            }
            let name = info
                .get_property_val_str("name")
                .unwrap_or("Nimba")
                .to_owned();
            let port = info.get_port();
            let entry = found.entry(fingerprint.clone()).or_insert_with(|| Found {
                name,
                code: crate::secure_link::pairing_code(&fingerprint),
                fingerprint,
                addresses: Vec::new(),
            });
            for ip in info.get_addresses() {
                if ip.is_ipv4() {
                    let address = format!("{ip}:{port}");
                    if !entry.addresses.contains(&address) {
                        entry.addresses.push(address);
                    }
                }
            }
        }
    }
    let _ = daemon.shutdown();
    Ok(found
        .into_values()
        .filter(|server| !server.addresses.is_empty())
        .collect())
}

/// The current addresses of the server with this fingerprint, if it is heard.
pub fn locate(fingerprint: &str, wait: Duration) -> Vec<String> {
    browse(wait)
        .unwrap_or_default()
        .into_iter()
        .find(|server| server.fingerprint == fingerprint)
        .map(|server| server.addresses)
        .unwrap_or_default()
}
