require("dotenv").config();
const { getTrendingAINews, generateViralPost, saveToHistory } = require("./summarizer");
const axios = require("axios");
const fs = require("fs");
const path = require("path");

const configPath = path.join(__dirname, "config.json");
const config = JSON.parse(fs.readFileSync(configPath, "utf8"));

/**
 * Publishes the generated post to LinkedIn.
 */
async function postToLinkedIn(text, article) {
  const token = process.env.LINKEDIN_ACCESS_TOKEN;
  const personUrn = process.env.LINKEDIN_PERSON_ID;

  if (!token || !personUrn) {
    throw new Error("Missing LinkedIn credentials in .env");
  }

  const url = "https://api.linkedin.com/v2/ugcPosts";
  
  const finalPostText = `${text}\n\n👇 Want more AI insights like this?\nSubscribe to my free daily newsletter: ${config.newsletter_url}`;

  const body = {
    author: personUrn,
    lifecycleState: "PUBLISHED",
    specificContent: {
      "com.linkedin.ugc.ShareContent": {
        shareCommentary: { text: finalPostText },
        shareMediaCategory: "ARTICLE",
        media: [{
          status: "READY",
          description: { text: article.title },
          originalUrl: article.link,
          title: { text: "Trending AI Insights" }
        }]
      }
    },
    visibility: { "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC" }
  };

  try {
    const response = await axios.post(url, body, {
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json",
        "X-Restli-Protocol-Version": "2.0.0"
      }
    });
    console.log("✅ Successfully posted to LinkedIn!");
    return response.data.id;
  } catch (error) {
    const errorDetails = error.response ? error.response.data : error.message;
    console.error("❌ LinkedIn API Error:", JSON.stringify(errorDetails, null, 2));
    throw new Error("Failed to post to LinkedIn");
  }
}

async function main() {
  console.log("🚀 Starting AI LinkedIn Bot...");
  
  try {
    // 1. Scout and Pick the best news
    const article = await getTrendingAINews();
    
    // 2. Generate summary with Viral Hook
    console.log("✍️ Generating viral post content...");
    const summary = await generateViralPost(article);

    console.log("\n--- VIRAL POST PREVIEW ---");
    console.log(summary);
    console.log("--------------------------\n");

    // 3. Publish to LinkedIn
    await postToLinkedIn(summary, article);

    // 4. Record successful post to history
    saveToHistory(article.link);
    console.log("💾 Post recorded in history.");

  } catch (error) {
    if (error.message === "No new articles found since last run.") {
      console.log("😴 No new news to share right now. Checking again later.");
    } else {
      console.error("💥 Fatal Error:", error.message);
    }
  }
}

main();
