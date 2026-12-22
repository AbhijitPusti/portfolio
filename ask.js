// "Ask about me": answers questions instantly from the facts in info.md.
import { parseFacts, search, smallTalk } from "./ask-search.js";

const find = (selector) => document.querySelector(selector);
const log = find("#ask-log");
const form = find("#ask-form");
const input = find("#ask-input");

const presets = [
  "Where do you work?",
  "What AI projects have you built?",
  "What are your AI skills?",
  "What are your backend skills?",
  "What have you achieved at work?",
  "What did you study?",
  "What are you learning now?",
  "How can I contact you?",
];

function addMessage(kind, text) {
  const message = document.createElement("p");
  message.className = kind;
  // Split on web addresses so they can be shown as links. Text is never treated as HTML.
  for (const part of text.split(/(https:\/\/\S+)/)) {
    if (kind === "reply" && part.startsWith("https://")) {
      const link = document.createElement("a");
      link.href = part;
      link.textContent = part.replace(/^https:\/\/(www\.)?/, "");
      message.append(link);
    } else {
      message.append(part);
    }
  }
  log.append(message);
  return message;
}

const response = await fetch("info.md");
if (!response.ok) throw new Error(`info.md could not be loaded (${response.status}).`);
const facts = parseFacts(await response.text());

function answer(question) {
  log.hidden = false;
  const asked = addMessage("question", question);
  const friendly = smallTalk(question);
  const replies = friendly ? [friendly] : search(facts, question).map((fact) => fact.text);
  if (replies.length === 0) {
    replies.push("I don't know. Try asking about my work, projects, skills or education.");
  }
  for (const reply of replies) addMessage("reply", reply);
  // Bring the newest question to the top, so a long answer is read from its start.
  log.scrollTop = asked.offsetTop - log.offsetTop - 20;
}

for (const question of presets) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = question;
  button.addEventListener("click", () => answer(question));
  find("#ask-presets").append(button);
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const question = input.value.trim();
  if (!question) return;
  input.value = "";
  answer(question);
});

// The section stays hidden if the facts or this script fail to load.
find("#ask").hidden = false;
