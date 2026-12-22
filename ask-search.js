// Finds the facts in info.md that answer a question. No AI is involved:
// a fact is an answer only if it covers every meaningful word in the question.

// Words that say nothing about the topic.
const FILLER = new Set(
  `a an the r u ur anything and or of to in on at for from with by about as into is are was were be been am do does did
  done has have had can could would will should may i me my you your he him his she her they them their
  it its this that these those there here what which when where how whom whose abhijit pusti know
  knows known use uses used using tell show give see find please hi hello hey thanks thank any some get got go
  went also ever just so if then kind type familiar able more describe explain`.split(/\s+/).map(stem),
);

// Words that can be ignored when nothing matches with them included,
// such as "work" in "Does he work with Docker?".
const WEAK = new Set(["work", "experience", "skill", "make", "made", "good", "current"].map(stem));

function stem(word) {
  if (word.length < 4) return word;
  return word
    .replace(/ie[sd]$/, "y")
    .replace(/([^s])s$/, "$1")
    .replace(/(...)(?:ing|ed)$/, "$1")
    .replace(/e$/, "");
}

function split(text) {
  return text
    .toLowerCase()
    .replace(/[’`]/g, "'")
    .replace(/n't\b/g, " not")
    .replace(/'(s|m|re|ve|ll|d)\b/g, "")
    .replace(/(\w)[.-](?=\w)/g, "$1") // Node.js -> nodejs, back-end -> backend
    .match(/[\p{L}\p{N}]+[+#]*/gu) ?? [];
}

export function parseFacts(markdown) {
  return markdown
    .split(/^## /m)
    .slice(1)
    .map((block) => {
      const [title, wordsLine, ...rest] = block.trim().split("\n");
      const words = wordsLine.replace(/^Words:/, "").split(",").map((word) => word.trim());
      const text = rest.join(" ").trim();
      return {
        title,
        text,
        topic: new Set([
          ...split(title).map(stem),
          ...words.map((word) => split(word).map(stem).join(" ")),
        ]),
        body: new Set(split(text).map(stem)),
      };
    });
}

// True if one added, missing, wrong or swapped letter separates the words.
function isTypo(a, b) {
  if (a.length < 6 || Math.abs(a.length - b.length) > 1) return false;
  let start = 0;
  while (start < a.length && a[start] === b[start]) start += 1;
  const restA = a.slice(start);
  const restB = b.slice(start);
  return (
    restA.slice(1) === restB.slice(1) ||
    restA.slice(1) === restB ||
    restA === restB.slice(1) ||
    (restA[0] === restB[1] && restA[1] === restB[0] && restA.slice(2) === restB.slice(2))
  );
}

function bestMatches(facts, words) {
  if (words.length === 0) return [];
  const score = (fact) => {
    let total = 0;
    for (const word of words) {
      if (fact.topic.has(word)) total += 3;
      else if (fact.body.has(word)) total += 1;
      else return 0;
    }
    return total;
  };
  const scored = facts.map((fact) => ({ fact, score: score(fact) }));
  const best = Math.max(...scored.map((item) => item.score));
  if (best === 0) return [];
  const matches = scored.filter((item) => item.score === best).map((item) => item.fact);
  // A word found only inside answers, such as "Python", is best answered once.
  return best === words.length ? matches.slice(0, 1) : matches;
}

const TOPICS = "my work, projects, skills or education";
const GREETING = /^(?:(?:hi+|hello+|hey+|hiya|yo|namaste|greetings|good (?:morning|afternoon|evening|day)|there|abhijit) ?)+/;

// Replies to a message that is only small talk. They state no facts about Abhijit.
const SMALL_TALK = [
  [/^(how are (you|u)|how r u|how is it going|how are things|whats up|what up|sup|how do you do)( doing)?( today)?$/,
    `Thanks for asking! This is a simple search, so ask about ${TOPICS}.`],
  [/^((ok|okay) )?(thanks|thank you|thank u|thx|ty|cheers)( (a lot|so much|very much|for your help|for the help|abhijit))?$/,
    "You're welcome!"],
  [/^(ok|okay|cool|nice|great|awesome|wow|good|got it|alright|perfect|interesting)( thanks| thank you)?$/,
    `Glad to help. You can also ask about ${TOPICS}.`],
  [/^(bye|goodbye|bye bye|see you|see ya|good night|take care)( later)?$/, "Bye! Thanks for visiting."],
  [/^nice to meet you$/, "Nice to meet you too!"],
  [/^(help|help me|can you help me|what can (you|i|u) (do|ask|answer)( you| here| about)?|what (do|should) i ask( you)?|what (is|does) this( do)?|how does this work)$/,
    `Ask about ${TOPICS}, or pick a question above. Every answer is a fact I wrote.`],
  [/^(are|r) (you|u) (an? )?(real|human|person|real person|bot|robot|chatbot|ai|ai chatbot|abhijit)$/,
    "This is a simple search, not a person or an AI. The answers are facts I wrote."],
];

// Returns a friendly reply, or undefined if the message asks something else.
export function smallTalk(message) {
  const text = message
    .toLowerCase()
    .replace(/['’]s\b/g, message.match(/what['’]s up/i) ? "s" : " is")
    .replace(/[^\p{L}\p{N} ]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  const rest = text.replace(GREETING, "").trim();
  if (text && !rest) return `Hi! Ask me about ${TOPICS}.`;
  return SMALL_TALK.find(([pattern]) => pattern.test(rest) || pattern.test(text))?.[1];
}

// Returns the matching facts, or an empty list for "I don't know".
export function search(facts, question) {
  const vocabulary = new Set(facts.flatMap((fact) => [...fact.topic, ...fact.body]));
  const phrases = [...vocabulary].filter((word) => word.includes(" "));
  const toWords = (text) => {
    // Phrases such as "email address" count as one word, so "home address" cannot match them.
    let rest = ` ${split(text).map(stem).join(" ")} `;
    const found = phrases.filter((phrase) => rest.includes(` ${phrase} `));
    for (const phrase of found) rest = rest.replace(` ${phrase} `, " ");
    const words = rest
      .trim()
      .split(" ")
      .filter((word) => word && !FILLER.has(word))
      .map((word) =>
        vocabulary.has(word) ? word : [...vocabulary].find((known) => isTypo(word, known)) ?? word,
      );
    return [...new Set([...found, ...words])];
  };
  const find = (words) => {
    const matches = bestMatches(facts, words);
    if (matches.length > 0) return matches;
    const strong = words.filter((word) => !WEAK.has(word));
    return strong.length < words.length ? bestMatches(facts, strong) : [];
  };

  const whole = find(toWords(question));
  if (whole.length > 0) return whole;

  // "Which languages and databases do you know?" asks two things. Answer only if both match.
  const parts = question.split(/,|\band\b/i).map(toWords).filter((words) => words.length > 0);
  if (parts.length < 2) return [];
  const answers = parts.map(find);
  return answers.every((matches) => matches.length > 0) ? [...new Set(answers.flat())] : [];
}
