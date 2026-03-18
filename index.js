require("dotenv").config();
const { getNextLesson, generateViralPost, updateState } = require("./summarizer");
const axios = require("axios");
const fs = require("fs");
const path = require("path");

const configPath = path.join(__dirname, "config.json");
const config = JSON.parse(fs.readFileSync(configPath, "utf8"));

/**
 * Downloads a YouTube thumbnail and uploads it to LinkedIn.
 */
async function uploadThumbnail(videoUrl, token, personUrn, log) {
  try {
    const videoIdMatch = videoUrl.match(/(?:v=|\/)([a-zA-Z0-9_-]{11})/);
    if (!videoIdMatch) return null;
    const videoId = videoIdMatch[1];
    const thumbUrl = `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`;

    log(`📸 Downloading thumbnail: ${thumbUrl}`);
    const thumbResponse = await axios.get(thumbUrl, { responseType: "arraybuffer" });
    
    // 1. Initialize Upload
    const initUrl = "https://api.linkedin.com/rest/images?action=initializeUpload";
    const initBody = { initializeUploadRequest: { owner: personUrn } };
    const initHeaders = {
      "Authorization": `Bearer ${token}`,
      "LinkedIn-Version": "202512",
      "X-Restli-Protocol-Version": "2.0.0"
    };
    
    const initResponse = await axios.post(initUrl, initBody, { headers: initHeaders, timeout: 30000 });
    const { uploadUrl, image } = initResponse.data.value;

    // 2. Upload Binary
    log(`⬆️ Uploading thumbnail to LinkedIn...`);
    await axios.put(uploadUrl, thumbResponse.data, {
      headers: { "Content-Type": "image/jpeg" },
      timeout: 30000
    });

    return image;
  } catch (error) {
    log(`⚠️ Thumbnail upload failed: ${error.message}. Falling back to standard link.`);
    return null;
  }
}

/**
 * Publishes the generated post to LinkedIn.
 */
async function postToLinkedIn(text, lesson, log) {
  const token = process.env.LINKEDIN_ACCESS_TOKEN;
  const personUrn = process.env.LINKEDIN_PERSON_ID;

  if (!token || !personUrn) {
    throw new Error("Missing LinkedIn credentials in .env");
  }

  const imageUrn = await uploadThumbnail(lesson.videoUrl, token, personUrn, log);

  const url = "https://api.linkedin.com/v2/ugcPosts";
  let finalPostText = `${text}\n\n👉 Follow my "AI from Scratch" daily training series here:\n${config.newsletter_url}`;

  if (finalPostText.length > 2990) {
    log(`⚠️ Post too long (${finalPostText.length} chars). Truncating...`);
    finalPostText = finalPostText.slice(0, 2980) + "... (truncated)";
  }

  const body = {
    author: personUrn,
    lifecycleState: "PUBLISHED",
    specificContent: {
      "com.linkedin.ugc.ShareContent": {
        shareCommentary: { text: finalPostText },
        shareMediaCategory: imageUrn ? "IMAGE" : "ARTICLE",
        media: [
          {
            status: "READY",
            description: { text: lesson.description },
            ...(imageUrn 
              ? { media: imageUrn, title: { text: `Day ${lesson.day}: ${lesson.title}` } }
              : { originalUrl: lesson.videoUrl, title: { text: `Day ${lesson.day}: ${lesson.title}` } }
            )
          }
        ]
      }
    },
    visibility: { "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC" }
  };

  try {
    const response = await axios.post(url, body, {
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json",
        "X-Restli-Protocol-Version": "2.0.0",
        "LinkedIn-Version": "202512"
      },
      timeout: 30000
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

  log("🚀 Starting AI Training LinkedIn Bot...");

  try {
    const lesson = await getNextLesson();
    log(`🔍 Preparing Day ${lesson.day}: ${lesson.title}`);

    const postContent = await generateViralPost(lesson);
    log("\n--- TRAINING POST PREVIEW ---\n" + postContent + "\n--------------------------\n");

    await postToLinkedIn(postContent, lesson, log);
    updateState(lesson);
    log(`✅ State updated to Day ${lesson.day + 1}.`);

  } catch (error) {
    log(`🚨 Fatal Error: ${error.message}`);
    process.exitCode = 1;
  } finally {
    logStream.on('finish', () => {
      process.exit();
    });
    logStream.end();
  }
}

main();
