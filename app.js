const API_BASE = ""; // same server. Alag backend ho to "https://your-backend.onrender.com" daalein.

const el = (id) => document.getElementById(id);
const step1 = el("step1");
const step2 = el("step2");
const step3 = el("step3");
const numberInput = el("number");
const dbInput = el("databaseUrl");
const deployBtn = el("deployBtn");
const codeBox = el("code");
const sessionBox = el("session");
const copyBtn = el("copyBtn");
const shareBtn = el("shareBtn");
const errorBox = el("error");

let pollTimer = null;
let sessionValue = "";

function showError(msg) {
  errorBox.textContent = msg;
  errorBox.classList.remove("hidden");
}

function clearError() {
  errorBox.classList.add("hidden");
}

function show(step) {
  step1.classList.add("hidden");
  step2.classList.add("hidden");
  step3.classList.add("hidden");
  step.classList.remove("hidden");
}

function resetBtn() {
  deployBtn.textContent = "Generate Session";
  deployBtn.disabled = false;
}

async function deploy() {
  clearError();
  const number = numberInput.value.replace(/[^0-9]/g, "");
  const databaseUrl = dbInput.value.trim();

  if (number.length < 8 || number.length > 15) {
    return showError("Sahi WhatsApp number daalein (country code ke saath, bina + ya space).");
  }
  if (!/^postgres(ql)?:\/\//i.test(databaseUrl)) {
    return showError("Sahi PostgreSQL DATABASE_URL daalein (postgres:// se shuru hona chahiye).");
  }

  deployBtn.textContent = "Generating…";
  deployBtn.disabled = true;

  try {
    const res = await fetch(`${API_BASE}/api/pair`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ number, databaseUrl }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Generate fail ho gaya.");

    codeBox.textContent = data.pairingCode || "•••• ••••";

    if (data.status === "done" && data.session) {
      showSession(data.session);
      return;
    }

    show(step2);
    startPolling(data.id);
  } catch (e) {
    showError(e.message);
    resetBtn();
  }
}

function showSession(session) {
  sessionValue = session;
  sessionBox.textContent = session;
  show(step3);
  resetBtn();
}

function startPolling(id) {
  stopPolling();
  pollTimer = setInterval(async () => {
    try {
      const res = await fetch(`${API_BASE}/api/status/${id}`);
      if (res.status === 404) {
        stopPolling();
        showError("Job nahi mila. Dobara try karein.");
        resetBtn();
        return;
      }
      const data = await res.json();

      if (data.pairingCode) codeBox.textContent = data.pairingCode;

      if (data.status === "done" && data.session) {
        stopPolling();
        showSession(data.session);
      } else if (data.status === "error") {
        stopPolling();
        showError(data.error || "Kuch galat ho gaya. Dobara try karein.");
        resetBtn();
      }
    } catch (e) {
      /* network hiccup — agli poll pe retry */
    }
  }, 2500);
}

function stopPolling() {
  if (pollTimer) clearInterval(pollTimer);
  pollTimer = null;
}

async function copySession() {
  try {
    await navigator.clipboard.writeText(sessionValue);
    copyBtn.textContent = "Copied ✅";
    setTimeout(() => (copyBtn.textContent = "Copy Session"), 1500);
  } catch (e) {
    /* clipboard block ho to ignore */
  }
}

async function share() {
  const url = window.location.origin;
  const text = "Mera bot deploy karo, ek click me online 👇";
  if (navigator.share) {
    try {
      await navigator.share({ title: "Raganork Deploy", text, url });
    } catch (e) {
      /* user ne cancel kiya */
    }
  } else {
    await navigator.clipboard.writeText(`${text} ${url}`);
    shareBtn.textContent = "Link copied ✅";
    setTimeout(() => (shareBtn.textContent = "Share with friends 🤝"), 1500);
  }
}

deployBtn.addEventListener("click", deploy);
numberInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") deploy();
});
dbInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") deploy();
});
copyBtn.addEventListener("click", copySession);
shareBtn.addEventListener("click", share);
