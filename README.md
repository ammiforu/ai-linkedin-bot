# 🤖 AI-LinkedIn-Bot

An automated LinkedIn content engine that scouts trending AI news, ranks the best stories using Google Gemini, and generates viral, high-engagement posts to boost your personal brand and drive newsletter growth.

## 🚀 Features

- **Multi-Source Scouting:** Fetches top AI news from 20+ RSS feeds (TechCrunch, The Verge, OpenAI, Reddit, etc.).
- **Smart Ranking:** Uses **Gemini 1.5 Flash** to analyze headlines and select the story most likely to go viral.
- **Automated Content Creation:** Generates structured, high-engagement LinkedIn posts with hooks, bullet points, and calls-to-action.
- **Rich Media Support:** Automatically scrapes article images and uploads them to LinkedIn.
- **History Tracking:** Prevents duplicate posts by maintaining a local history of shared articles.
- **Newsletter Integration:** Automatically appends a customizable newsletter link to every post.

## 🛠️ Tech Stack

- **Runtime:** Node.js
- **AI Model:** Google Gemini 1.5 Flash
- **APIs:** LinkedIn Marketing Developer Platform
- **Libraries:** Axios, Cheerio, RSS-Parser, Dotenv

## 📋 Prerequisites

- **Node.js** (v16+ recommended)
- **Google Gemini API Key:** [Get it here](https://aistudio.google.com/app/apikey)
- **LinkedIn Developer App:**
  - Create an app at the [LinkedIn Developer Portal](https://www.linkedin.com/developers/).
  - Add the **Share on LinkedIn** and **Sign In with LinkedIn** products.
  - Obtain a **3rd Party Member Token** with `w_member_social` permissions.

## ⚙️ Setup & Installation

1. **Clone the repository:**
   ```bash
   git clone https://github.com/yourusername/ai-linkedin-bot.git
   cd ai-linkedin-bot
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure Environment Variables:**
   Create a `.env` file in the root directory (based on `.env.template`):
   ```env
   GEMINI_API_KEY=your_gemini_api_key
   LINKEDIN_ACCESS_TOKEN=your_oauth_access_token
   LINKEDIN_PERSON_ID=urn:li:person:YOUR_PERSON_ID
   ```

4. **Customize Config:**
   Update `config.json` with your preferred RSS feeds and newsletter URL:
   ```json
   {
     "feeds": [ ... ],
     "newsletter_url": "https://your-newsletter.com"
   }
   ```

## 🚀 Usage

### Run the Bot
To fetch news, generate a post, and publish it to LinkedIn:
```bash
node index.js
```

### Test LinkedIn API
To verify your LinkedIn credentials with a simple test post:
```bash
node test_post.js
```

## 📅 Scheduling

You can automate the bot to run daily or weekly. For Windows users, a `schedule_bot.ps1` script is included to help set up a Task Scheduler entry.

## 📄 License

This project is licensed under the ISC License.
