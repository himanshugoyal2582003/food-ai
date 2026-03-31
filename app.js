const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

// ✅ DATA
const meals = require("./meals_500.json");

const diseaseMineralMap = {
  diabetes: ["fiber", "magnesium"],
  bp: ["potassium", "calcium"],
  anemia: ["iron"],
};

// ✅ GEMINI
const { GoogleGenerativeAI } = require("@google/generative-ai");

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// 🧠 PARSE TEXT (ONLY ONE ROUTE)
app.post("/parse-text", async (req, res) => {
  try {
    const { text } = req.body;

    const model = genAI.getGenerativeModel({
      model: "gemini-1.5-flash-latest",
    });

    const prompt = `
Extract structured meal preferences.

Return JSON:
{
  "calories": number,
  "protein": number,
  "disease": string,
  "lowOil": boolean,
  "lowSugar": boolean,
  "foodType": string,
  "allergies": string[]
}

Text: ${text}
    `;

    const result = await model.generateContent(prompt);
    let response = result.response.text();

    // clean markdown
    response = response.replace(/```json|```/g, "").trim();

    let data = JSON.parse(response);

    // ✅ fallback safety
    data.calories = Number(data.calories) || 0;
    data.protein = Number(data.protein) || 0;
    data.allergies = data.allergies || [];

    console.log("🧠 Parsed:", data);

    res.json(data);

  } catch (err) {
    console.error("❌ Gemini Error:", err.message);

    // 🔥 fallback parser (VERY IMPORTANT)
    const text = req.body.text.toLowerCase();

    const fallback = {
      calories: Number((text.match(/(\d+)/) || [])[1]) || 0,
      protein: 0,
      disease: text.includes("diabetes") ? "diabetes" : "",
      lowOil: text.includes("low oil"),
      lowSugar: text.includes("low sugar"),
      foodType: text.includes("veg") ? "veg" : "",
      allergies: [],
    };

    console.log("⚡ Fallback used:", fallback);

    res.json(fallback);
  }
});

// 🧮 totals
function calculateTotals(meal) {
  let totalCalories = 0;
  let totalProtein = 0;
  let totalMinerals = {};

  meal.items.forEach((item) => {
    totalCalories += item.calories;
    totalProtein += item.protein;

    for (let key in item.minerals) {
      totalMinerals[key] =
        (totalMinerals[key] || 0) + item.minerals[key];
    }
  });

  return { totalCalories, totalProtein, totalMinerals };
}

// 🍱 RECOMMEND
app.post("/recommend-meals", (req, res) => {
  const user = req.body;

  console.log("👤 User:", user);

  let filtered = meals.filter((meal) => {
    if (!meal.isAvailable) return false;

    if (user.disease && !meal.diseaseSafe.includes(user.disease))
      return false;

    if (user.lowOil && meal.oilLevel === "high") return false;
    if (user.lowSugar && meal.sugarLevel === "high") return false;

    if (user.foodType && meal.type !== user.foodType) return false;

    return true;
  });

  let scored = filtered.map((meal) => {
    const { totalCalories, totalProtein, totalMinerals } =
      calculateTotals(meal);

    let score = 0;

    if (user.calories > 0) {
      let calDiff = Math.abs(user.calories - totalCalories);
      let penalty = (calDiff / user.calories) * 100;
      score += Math.max(0, 100 - penalty);
    }

    if (user.protein > 0) {
      let protDiff = Math.abs(user.protein - totalProtein);
      let penalty = (protDiff / user.protein) * 100;
      score += Math.max(0, 100 - penalty);
    }

    if (meal.oilLevel === "low") score += 20;
    if (meal.sugarLevel === "low") score += 20;

    const needed = diseaseMineralMap[user.disease] || [];

    needed.forEach((mineral) => {
      if (totalMinerals[mineral]) score += 30;
    });

    return {
      name: meal.name,
      match: Math.min(100, Math.floor(score / 2)),
      totalCalories,
      totalProtein,
      image: meal.image,
      mess: meal.mess,
      price: meal.price,
      rating: meal.rating,
      deliveryTime: meal.deliveryTime,
      tags: meal.tags,
      description: meal.description,
    };
  });

  scored.sort((a, b) => b.match - a.match);

  res.json(scored.slice(0, 5));
});

// 🚀 START
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});