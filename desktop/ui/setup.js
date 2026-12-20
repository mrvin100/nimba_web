// Setup page bundled with the desktop app: asks for the bank's Nimba server
// address, saves it through the app, which then opens the server.
const { invoke } = window.__TAURI__.core;

const form = document.getElementById("server-form");
const input = document.getElementById("server-url");
const error = document.getElementById("error");
const submit = document.getElementById("submit");

invoke("server_url")
  .then((saved) => {
    if (saved) input.value = saved;
  })
  .catch(() => {});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  error.hidden = true;
  submit.disabled = true;
  try {
    await invoke("save_server_url", { url: input.value });
  } catch (message) {
    error.textContent = String(message);
    error.hidden = false;
    submit.disabled = false;
  }
});
