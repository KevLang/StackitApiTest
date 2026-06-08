const form = document.getElementById("testForm");
const resultEl = document.getElementById("result");
const submitBtn = document.getElementById("submitBtn");
const modelsBtn = document.getElementById("modelsBtn");

const fieldsToPersist = ["baseUrl", "apiPath", "modelsPath", "model", "systemPrompt", "temperature", "maxTokens"];

function setResult(text) {
  resultEl.textContent = text;
}

function loadPersistedValues() {
  fieldsToPersist.forEach((id) => {
    const value = localStorage.getItem(`stackit_test_${id}`);
    if (value !== null) {
      document.getElementById(id).value = value;
    }
  });
}

function persistValues() {
  fieldsToPersist.forEach((id) => {
    const value = document.getElementById(id).value;
    localStorage.setItem(`stackit_test_${id}`, value);
  });
}

function setLoading(isLoading) {
  submitBtn.disabled = isLoading;
  modelsBtn.disabled = isLoading;
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  persistValues();

  const body = {
    token: document.getElementById("token").value,
    baseUrl: document.getElementById("baseUrl").value,
    apiPath: document.getElementById("apiPath").value,
    model: document.getElementById("model").value,
    systemPrompt: document.getElementById("systemPrompt").value,
    userPrompt: document.getElementById("userPrompt").value,
    temperature: document.getElementById("temperature").value,
    maxTokens: document.getElementById("maxTokens").value,
  };

  setLoading(true);
  setResult("Sende Anfrage...");

  try {
    const response = await fetch("/api/test", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    const payload = await response.json();

    if (!response.ok || !payload.success) {
      setResult(JSON.stringify(payload, null, 2));
      return;
    }

    const textOutput = payload.content || "(Kein content-Feld gefunden. Siehe rawResponse.)";
    const output = {
      content: textOutput,
      rawResponse: payload.rawResponse,
    };

    setResult(JSON.stringify(output, null, 2));
  } catch (error) {
    setResult(`Client-Fehler: ${error.message}`);
  } finally {
    setLoading(false);
  }
});

modelsBtn.addEventListener("click", async () => {
  persistValues();

  const body = {
    token: document.getElementById("token").value,
    baseUrl: document.getElementById("baseUrl").value,
    modelsPath: document.getElementById("modelsPath").value,
  };

  setLoading(true);
  setResult("Lade verfuegbare Modelle...");

  try {
    const response = await fetch("/api/models", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    const payload = await response.json();

    if (!response.ok || !payload.success) {
      setResult(JSON.stringify(payload, null, 2));
      return;
    }

    setResult(JSON.stringify(payload.models, null, 2));
  } catch (error) {
    setResult(`Client-Fehler: ${error.message}`);
  } finally {
    setLoading(false);
  }
});

loadPersistedValues();
