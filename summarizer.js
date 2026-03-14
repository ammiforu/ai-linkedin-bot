const { GoogleGenerativeAI } = require("@google/generative-ai");
const fs = require("fs");
const path = require("path");
const Parser = require("rss-parser");
require("dotenv").config();

const configPath = path.join(__dirname, "config.json");
const curriculumPath = path.join(__dirname, "curriculum.json");
const statePath = path.join(__dirname, "curriculum_state.json");

const config = JSON.parse(fs.readFileSync(configPath, "utf8"));
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const parser = new Parser();

async function discoverNewTrainingLesson(lastLesson) {
  console.log(`?? Entering "Auto-Discovery Mode" to find the next lesson after: ${lastLesson.title}`);
  let allContent = [];

  for (const url of config.feeds) {
    try {
      const feed = await parser.parseURL(url);
      const items = feed.items.slice(0, 10).map(item => ({
        title: item.title,
        link: item.link,
        snippet: item.contentSnippet || item.title,
        source: feed.title || "AI Research"
      }));
      allContent = allContent.concat(items);
    } catch (e) { console.log(`?? Failed to fetch from ${url}`); }
  }

  const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
  const contentList = allContent.map((a, i) => `[${i}] ${a.title} (${a.source})`).join("\n");

  const rankPrompt = `
    The user is learning AI from scratch. They just finished: "${lastLesson.title}".
    Based on this list of recent AI articles and videos, pick the ONE that is the best technical "Next Step" or deep-dive lesson.
    Focus on: Tutorials, Architecture Deep Dives, and Technical Fundamentals. Avoid simple news or gossip.

    CONTENT LIST:
    ${contentList}

    Return ONLY the index number of the best training content.
  `;

  try {
    const result = await model.generateContent(rankPrompt);
    const indexStr = result.response.text().trim().match(/\d+/);
    const bestIndex = indexStr ? parseInt(indexStr[0]) : 0;
    const winner = allContent[bestIndex];

    return {
      day: lastLesson.day + 1,
      title: winner.title,
      description: `Discovered Next Step: ${winner.snippet.slice(0, 200)}...`,
      videoUrl: winner.link,
      isAutoDiscovered: true
    };
  } catch (e) {
    console.log(`?? Auto-Discovery failed: ${e.message}`);
    return null;
  }
}

async function getNextLesson() {
  if (!fs.existsSync(curriculumPath)) throw new Error("Curriculum file not found.");
  if (!fs.existsSync(statePath)) fs.writeFileSync(statePath, JSON.stringify({ currentDay: 1 }));

  const curriculum = JSON.parse(fs.readFileSync(curriculumPath, "utf8"));
  const state = JSON.parse(fs.readFileSync(statePath, "utf8"));

  const lesson = curriculum.find(l => l.day === state.currentDay);
  if (!lesson) {
    const lastLesson = curriculum[curriculum.length - 1];
    const discovered = await discoverNewTrainingLesson(lastLesson);
    if (discovered) return discovered;
    
    // Fallback if discovery fails
    console.log("Discovery failed. Restarting curriculum.");
    state.currentDay = 1;
    fs.writeFileSync(statePath, JSON.stringify(state, null, 2));
    return curriculum[0];
  }
  return lesson;
}

function updateState() {
  const state = JSON.parse(fs.readFileSync(statePath, "utf8"));
  state.currentDay += 1;
  fs.writeFileSync(statePath, JSON.stringify(state, null, 2));
}

async function generateViralPost(lesson) {
  try {
    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
    const prompt = `
      Write a high-engagement LinkedIn post teaching a concept from this AI training lesson: "${lesson.title}"
      Context: ${lesson.description}
      Lesson Number: Day ${lesson.day} of "AI from Scratch"
      ${lesson.isAutoDiscovered ? "This is an advanced lesson discovered via automated research." : ""}

      STYLE GUIDE (Senior Architect Persona):
      1. THE HOOK: Start with a contrarian or challenging opening about this specific lesson (e.g., "Most people think [X] is about [Y]. It's not."). Use short, punchy sentences.
      2. VISUAL STRUCTURE: Break the post into 3-4 distinct sections using a visual separator like "?" or "---".
      3. BINARY CONTRASTS: Use "It�s not [X]. It�s [Y]." framing to establish authority.
      4. BULLET POINTS: Use standard bullets (�) for technical or strategic takeaways. Keep them symmetrical and parallel.
      5. SPACING: Use micro-paragraphs (1-2 sentences max).
      6. EMOJIS: AVOID emojis in the body text.
      7. CLOSING: End with a strategic, self-reflective question.

      CONSTRAINTS:
      - Include the video link: ${lesson.videoUrl}
      - Return ONLY the post text. No conversational filler.
    `;
    const result = await model.generateContent(prompt);
    return result.response.text().trim();
  } catch (error) {
    console.log(`⚠️ Gemini Post Generation failed: ${error.message}`);
    return `📚 Day ${lesson.day}: ${lesson.title}\n\n${lesson.description}\n\nWatch here: ${lesson.videoUrl}\n\n#AI #Education #FromScratch`;
  }
}

module.exports = { getNextLesson, generateViralPost, updateState };
