const { GoogleGenerativeAI } = require("@google/generative-ai");
const Parser = require("rss-parser");
const axios = require("axios");
const cheerio = require("cheerio");
const fs = require("fs");
const path = require("path");
require("dotenv").config();

const configPath = path.join(__dirname, "config.json");
const historyPath = path.join(__dirname, "history.json");

const config = JSON.parse(fs.readFileSync(configPath, "utf8"));
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const parser = new Parser();

/**
 * Checks if an article has already been posted.
 */
function isAlreadyPosted(link) {
  if (!fs.existsSync(historyPath)) return false;
  const history = JSON.parse(fs.readFileSync(historyPath, "utf8"));
  return history.includes(link);
}

/**
 * Saves a posted article link to history.
 */
function saveToHistory(link) {
  let history = [];
  if (fs.existsSync(historyPath)) {
    history = JSON.parse(fs.readFileSync(historyPath, "utf8"));
  }
  history.push(link);
  // Keep history manageable (last 100 posts)
  if (history.length > 100) history.shift();
  fs.writeFileSync(historyPath, JSON.stringify(history, null, 2));
}

/**
 * Scrapes the full text of an article.
 */
async function scrapeFullContent(url) {
  try {
    const { data } = await axios.get(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36"
      },
      timeout: 5000
    });
    const $ = cheerio.load(data);
    
    // Remove scripts, styles, and other noisy elements
    $("script, style, nav, footer, header, ads, .ads, .sidebar").remove();
    
    // Attempt to grab main content (common article tags)
    const content = $("article, .article-content, .post-content, main").text().trim() 
                  || $("body").text().trim();
    
    // Extract main image (OpenGraph image or first large image)
    const imageUrl = $('meta[property="og:image"]').attr('content') 
                  || $('meta[name="twitter:image"]').attr('content')
                  || $("article img").first().attr("src")
                  || $("img").first().attr("src");

    return { 
      content: content.slice(0, 10000), 
      imageUrl: imageUrl && imageUrl.startsWith('http') ? imageUrl : null 
    };
  } catch (error) {
    console.log(`⚠️ Scraping failed for ${url}: ${error.message}`);
    return { content: null, imageUrl: null };
  }
}

async function getTrendingAINews() {
  console.log(`🔍 Scouting ${config.feeds.length} high-engagement sources...`);
  let allArticles = [];

  for (const url of config.feeds) {
    try {
      const feed = await parser.parseURL(url);
      const items = feed.items.slice(0, 5).map(item => ({
        title: item.title,
        link: item.link,
        snippet: item.contentSnippet || item.title,
        source: feed.title || "AI Source"
      })).filter(item => !isAlreadyPosted(item.link));

      allArticles = allArticles.concat(items);
    } catch (e) {
      console.log(`⚠️ Failed to fetch from ${url}`);
    }
  }

  if (allArticles.length === 0) {
    throw new Error("No new articles found since last run.");
  }

  const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash-latest" });
  const newsList = allArticles.map((a, i) => `[${i}] ${a.title}`).join("\n");

  const rankPrompt = `
    You are a viral social media manager. Out of these AI news headlines, which ONE is most likely to get a HIGH CLICK-THROUGH RATE and engagement on LinkedIn today?
    Look for: controversial news, massive tool updates (OpenAI, Google), or life-changing AI breakthroughs.

    HEADLINES:
    ${newsList}

    Return ONLY the index number of the best headline.
  `;

  try {
    const result = await model.generateContent(rankPrompt);
    const indexStr = result.response.text().trim().match(/\d+/);
    const bestIndex = indexStr ? parseInt(indexStr[0]) : 0;
    
    const winner = allArticles[bestIndex];
    console.log(`🏆 Winner: ${winner.title}`);

    // Enhance winner with full content and image
    console.log(`📄 Extracting full content and image from ${winner.link}...`);
    const scraped = await scrapeFullContent(winner.link);
    winner.content = scraped.content || winner.snippet || "";
    winner.imageUrl = scraped.imageUrl;

    console.log("⏳ Waiting 30s to respect Gemini Free Tier rate limits...");
    await new Promise(resolve => setTimeout(resolve, 30000));

    return winner;
  } catch (e) {
    console.log(`⚠️ Ranking failed: ${e.message}`);
    if (e.response) console.log(JSON.stringify(e.response, null, 2));
    console.log("Picking latest news instead.");
    return allArticles[0];
  }
}

async function generateViralPost(article) {
  try {
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash-latest" });
    const articleContent = (article.content || article.snippet || "").slice(0, 4000);
    const prompt = `
      Write a high-engagement LinkedIn post about this AI news: "${article.title}"
      Full Article Content: "${articleContent}"

      STORYTELLING STRATEGY:
      1. Line 1: A powerful "hook" (e.g., "The way we work just changed forever." or "Is this the end of [X]?").
      2. Paragraph 1: Explain the news in 1-2 layman sentences. Make it sound urgent.
      3. 3 Bullet points of "Why you should care" - focus on real-world impact.
      4. A "Thought of the day" or a controversial opinion to spark debate.
      5. Question at the end to boost comments.
      
      CONSTRAINTS:
      - Use emojis strategically but sparingly.
      - Maintain a professional yet exciting tone.
      - Return ONLY the text. No conversational filler.
    `;
    const result = await model.generateContent(prompt);
    return result.response.text().trim();
  } catch (error) {
    console.log(`⚠️ Gemini Post Generation failed: ${error.message}`);
    const fallbackSnippet = (article.snippet || article.title || "").length > 2000 
      ? (article.snippet || article.title).slice(0, 2000) + "..." 
      : (article.snippet || article.title);
    return `🚨 AI News: ${article.title}\n\n${fallbackSnippet}\n\n#AI #TechNews`;
  }
}

module.exports = { getTrendingAINews, generateViralPost, saveToHistory };
