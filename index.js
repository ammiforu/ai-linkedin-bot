require("dotenv").config();
const { getTrendingAINews, generateViralPost, saveToHistory } = require("./summarizer");
const axios = require("axios");
const fs = require("fs");
const path = require("path");

const configPath = path.join(__dirname, "config.json");
const config = JSON.parse(fs.readFileSync(configPath, "utf8"));

/**
 * Register and upload an image to LinkedIn.
 * Returns the image URN.
 */
async function uploadImageToLinkedIn(imageUrl, token, personUrn) {
  try {
    console.log(`📸 Downloading image: ${imageUrl}`);
    const imageResponse = await axios.get(imageUrl, { responseType: 'arraybuffer' });
    const imageBuffer = Buffer.from(imageResponse.data, 'binary');

    // 1. Register Upload
    const registerUrl = "https://api.linkedin.com/v2/assets?action=registerUpload";
    const registerBody = {
      registerUploadRequest: {
        recipes: ["urn:li:digitalmediaRecipe:feedshare-image"],
        owner: personUrn,
        serviceRelationships: [{
          relationshipType: "OWNER",
          identifier: "urn:li:userGeneratedContent"
        }]
      }
    };

    const registerRes = await axios.post(registerUrl, registerBody, {
      headers: { "Authorization": `Bearer ${token}` }
    });

    const uploadUrl = registerRes.data.value.uploadMechanism["com.linkedin.digitalmedia.uploading.MediaUploadHttpRequest"].uploadUrl;
    const assetUrn = registerRes.data.value.asset;

    // 2. Upload Binary
    console.log("⬆️ Uploading image to LinkedIn...");
    await axios.put(uploadUrl, imageBuffer, {
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "image/jpeg" // Adjust based on actual type if needed
      }
    });

    return assetUrn;
  } catch (error) {
    console.error("⚠️ Image Upload failed:", error.message);
    return null;
  }
}

/**
 * Publishes the generated post to LinkedIn.
 */
async function postToLinkedIn(text, article, log) {
  const token = process.env.LINKEDIN_ACCESS_TOKEN;
  const personUrn = process.env.LINKEDIN_PERSON_ID;

  if (!token || !personUrn) {
    throw new Error("Missing LinkedIn credentials in .env");
  }

  const url = "https://api.linkedin.com/v2/ugcPosts";
  let finalPostText = `${text}\n\n👇 Want more AI insights like this?\nSubscribe to my free daily newsletter: ${config.newsletter_url}`;

  // Truncate if it exceeds LinkedIn's 3000 character limit
  if (finalPostText.length > 2990) {
    log(`⚠️ Post too long (${finalPostText.length} chars). Truncating...`);
    finalPostText = finalPostText.slice(0, 2980) + "... (truncated)";
  }

  let media = [];
  
  // Try to upload image if available
  if (article.imageUrl) {
    const imageUrn = await uploadImageToLinkedIn(article.imageUrl, token, personUrn);
    if (imageUrn) {
      media.push({
        status: "READY",
        description: { text: article.title },
        media: imageUrn,
        title: { text: "Trending AI Insights" }
      });
    }
  }

  // Fallback to article link if no image was successfully uploaded
  if (media.length === 0) {
    media.push({
      status: "READY",
      description: { text: article.title },
      originalUrl: article.link,
      title: { text: "Trending AI Insights" }
    });
  }

  const body = {
    author: personUrn,
    lifecycleState: "PUBLISHED",
    specificContent: {
      "com.linkedin.ugc.ShareContent": {
        shareCommentary: { text: finalPostText },
        shareMediaCategory: article.imageUrl ? "IMAGE" : "ARTICLE",
        media: media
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
    log("✅ Successfully posted to LinkedIn!");
    return response.data.id;
  } catch (error) {
    const errorDetails = error.response ? error.response.data : error.message;
    log(`❌ LinkedIn API Error: ${JSON.stringify(errorDetails, null, 2)}`);
    throw new Error("Failed to post to LinkedIn");
  }
}

async function main() {
  const logStream = fs.createWriteStream(path.join(__dirname, "bot.log"), { flags: 'a' });
  const log = (msg) => {
    const entry = `[${new Date().toISOString()}] ${msg}`;
    console.log(msg);
    logStream.write(entry + "\n");
  };

  log("🚀 Starting AI LinkedIn Bot...");
  
  try {
    const article = await getTrendingAINews();
    log(`✍️ Generating viral post content for: ${article.title}`);
    
    const summary = await generateViralPost(article);
    log("\n--- VIRAL POST PREVIEW ---\n" + summary + "\n--------------------------\n");

    await postToLinkedIn(summary, article, log);
    saveToHistory(article.link);
    log("💾 Post recorded in history.");

  } catch (error) {
    if (error.message === "No new articles found since last run.") {
      log("😴 No new news to share right now.");
    } else {
      log(`💥 Fatal Error: ${error.message}`);
    }
  } finally {
    logStream.end();
  }
}

main();
