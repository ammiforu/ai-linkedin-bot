require("dotenv").config();
const axios = require("axios");

async function testPost() {
  const token = process.env.LINKEDIN_ACCESS_TOKEN;
  const personUrn = process.env.LINKEDIN_PERSON_ID;

  const url = "https://api.linkedin.com/v2/ugcPosts";
  
  const body = {
    author: personUrn,
    lifecycleState: "PUBLISHED",
    specificContent: {
      "com.linkedin.ugc.ShareContent": {
        shareCommentary: { 
          text: "🚀 Testing my new AI News Automation bot! This is a simple text-link test.\n\nToday's top story: AI companies and their influence on politics.\n\n#AI #Automation #Tech" 
        },
        shareMediaCategory: "ARTICLE",
        media: [{
          status: "READY",
          description: { text: "AI companies are spending millions..." },
          originalUrl: "https://techcrunch.com/2026/03/03/ai-companies-are-spending-millions-to-thwart-this-former-tech-execs-congressional-bid/",
          title: { text: "AI News Update" }
        }]
      }
    },
    visibility: { "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC" }
  };

  try {
    console.log("Sending simple link post...");
    const response = await axios.post(url, body, {
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json",
        "X-Restli-Protocol-Version": "2.0.0"
      }
    });
    console.log("✅ API Response Code:", response.status);
    console.log("✅ Post URN:", response.data.id);
  } catch (error) {
    console.error("❌ Test Failed:", JSON.stringify(error.response ? error.response.data : error.message, null, 2));
  }
}

testPost();
