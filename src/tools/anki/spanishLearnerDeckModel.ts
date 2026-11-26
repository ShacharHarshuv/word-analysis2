import type { ModelDefinition } from "anki-apkg-export";

const cardCss = `
.card {
  font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
  font-size: 22px;
  line-height: 1.45;
  text-align: center;
  color: #1c1917;
  padding: 8px 12px;
}
.sentence {
  font-size: 1.15em;
  margin: 0.25em 0;
}
.target {
  font-weight: 700;
  color: #9f1239;
}
.divider {
  border: none;
  border-top: 1px solid #d6d3d1;
  margin: 1.1em 0;
}
.dict-word {
  font-size: 1.35em;
  font-weight: 700;
  margin: 0.15em 0;
}
.dict-meta {
  font-size: 0.72em;
  color: #57534e;
  margin-top: 0.35em;
}
.dict-pill {
  display: inline-block;
  margin-top: 0.65em;
  padding: 0.35em 0.75em;
  border-radius: 999px;
  background: #e0f2fe;
  color: #0c4a6e;
  font-size: 0.78em;
  line-height: 1.35;
  max-width: 95%;
}
.dict-conjugation {
  margin-top: 0.55em;
  font-size: 0.72em;
  color: #57534e;
  font-style: italic;
}
.dict-lemma {
  margin-top: 0.85em;
  font-size: 0.65em;
  color: #a8a29e;
}
`.trim();

function examplePickerScript(direction: "es-en" | "en-es") {
  return `
<script>
(function () {
  function escapeHtml(text) {
    return text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  function markedHtml(text) {
    return text.split(/(\\*\\*.+?\\*\\*)/g).map(function (part) {
      if (part.indexOf("**") === 0 && part.lastIndexOf("**") === part.length - 2) {
        return '<span class="target">' + escapeHtml(part.slice(2, -2)) + "</span>";
      }
      return escapeHtml(part);
    }).join("");
  }
  var raw = document.getElementById("ex-data");
  if (!raw) return;
  var examples = JSON.parse(raw.textContent);
  if (!examples.length) return;
  var seed = "{{Word}}\\0{{Definition}}\\0{{Card}}";
  var h = 0;
  for (var i = 0; i < seed.length; i++) {
    h = (Math.imul(31, h) + seed.charCodeAt(i)) | 0;
  }
  var ex = examples[Math.abs(h) % examples.length];
  var frontKey = "${direction === "es-en" ? "spanish" : "english"}";
  var backKey = "${direction === "es-en" ? "english" : "spanish"}";
  var frontEl = document.querySelector(".sentence-front");
  var backPrimary = document.querySelector(".sentence-back-primary");
  var backSecondary = document.querySelector(".sentence-back-secondary");
  if (frontEl) frontEl.innerHTML = markedHtml(ex[frontKey]);
  if (backPrimary) backPrimary.innerHTML = markedHtml(ex[frontKey]);
  if (backSecondary) backSecondary.innerHTML = markedHtml(ex[backKey]);
})();
</script>`.trim();
}

function questionShell(direction: "es-en" | "en-es") {
  return `
<div class="card">
  <div id="ex-data" style="display:none">{{text:Examples}}</div>
  <div class="sentence sentence-front"></div>
  ${examplePickerScript(direction)}
</div>`.trim();
}

function answerShell(direction: "es-en" | "en-es") {
  return `
<div class="card">
  <div id="ex-data" style="display:none">{{text:Examples}}</div>
  <div class="sentence sentence-back-primary"></div>
  <hr class="divider" />
  <div class="sentence sentence-back-secondary"></div>
  <hr class="divider" />
  <div class="dict-word">{{Word}}</div>
  <div class="dict-meta">{{POS}}</div>
  <div class="dict-pill">{{Definition}}</div>
  {{#Conjugation}}<div class="dict-conjugation">{{Conjugation}}</div>{{/Conjugation}}
  {{#Lemma}}<div class="dict-lemma">lemma: {{Lemma}}</div>{{/Lemma}}
  ${examplePickerScript(direction)}
</div>`.trim();
}

export const spanishLearnerDeckModel = {
  id: 1_601_000_004,
  name: "Spanish learner sense",
  fields: [
    "Id",
    "Word",
    "POS",
    "Definition",
    "Conjugation",
    "Lemma",
    "Examples",
  ],
  sortField: "Id",
  css: cardCss,
  templates: [
    {
      name: "Spanish → English",
      questionFormat: questionShell("es-en"),
      answerFormat: answerShell("es-en"),
      requiredFields: ["Word", "Examples"],
    },
    {
      name: "English → Spanish",
      questionFormat: questionShell("en-es"),
      answerFormat: answerShell("en-es"),
      requiredFields: ["Word", "Examples"],
    },
  ],
} satisfies ModelDefinition;
