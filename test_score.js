const meals = require("./meals_500.json");

function calculateTotals(meal) {
  let totalCalories = 0;
  let totalProtein = 0;
  let totalMinerals = {};

  meal.items.forEach((item) => {
    totalCalories += item.calories;
    totalProtein += item.protein;
  });

  return { totalCalories, totalProtein, totalMinerals };
}

function recommend(user) {
  let scored = meals.map((meal) => {
    const { totalCalories, totalProtein } = calculateTotals(meal);
    let score = 0;

    if (user.calories > 0) {
      score += Math.max(0, 100 - Math.abs(user.calories - totalCalories));
    }
    if (user.protein > 0) {
      score += Math.max(0, 100 - Math.abs(user.protein - totalProtein));
    }

    return { name: meal.name, score, match: Math.min(100, Math.floor(score / 2)), calories: totalCalories, protein: totalProtein };
  });

  scored.sort((a, b) => b.match - a.match);
  return scored.slice(0, 5);
}

console.log("OLD LOGIC:");
console.log("For 500 cal, 30 prot:", recommend({ calories: 500, protein: 30 }));
console.log("For 2000 cal, 150 prot:", recommend({ calories: 2000, protein: 150 }));

function recommendNew(user) {
  let scored = meals.map((meal) => {
    const { totalCalories, totalProtein } = calculateTotals(meal);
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

    return { name: meal.name, score, match: Math.min(100, Math.floor(score / 2)), calories: totalCalories, protein: totalProtein };
  });

  scored.sort((a, b) => b.match - a.match);
  return scored.slice(0, 5);
}

console.log("\nNEW LOGIC:");
console.log("For 500 cal, 30 prot:", recommendNew({ calories: 500, protein: 30 }));
console.log("For 800 cal, 50 prot:", recommendNew({ calories: 800, protein: 50 }));
console.log("For 2000 cal, 150 prot:", recommendNew({ calories: 2000, protein: 150 }));
