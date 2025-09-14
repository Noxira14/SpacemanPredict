const { getAllRounds, getLatestRounds } = require("../db");
const { mean, std, median } = require("simple-statistics"); // Need to install simple-statistics

// Placeholder for model storage
let trainedModel = null;

async function trainModel(threshold = 2.0, lookback = 10) {
    console.log(`Training model with threshold: ${threshold}, lookback: ${lookback}`);
    const allRounds = getAllRounds();
    if (allRounds.length < lookback + 1) {
        throw new Error("Not enough data to train the model. Need at least (lookback + 1) rounds.");
    }

    // Simple baseline: Store the threshold and lookback for prediction
    trainedModel = { threshold, lookback };

    // In a real ML implementation, this would involve feature engineering and model training
    // For now, we'll just simulate success.
    return Promise.resolve({ status: "training_completed", model_params: { threshold, lookback } });
}

async function predictNextMultiplier() {
    console.log("Predicting next multiplier...");
    if (!trainedModel) {
        throw new Error("Model not trained yet. Please run /train first.");
    }

    const { threshold, lookback } = trainedModel;
    const latestRounds = getLatestRounds(lookback);

    if (latestRounds.length < lookback) {
        throw new Error(`Not enough recent data for prediction. Need ${lookback} rounds, but only have ${latestRounds.length}.`);
    }

    const multipliers = latestRounds.map(r => r.multiplier);

    // Simple prediction logic: if average of last 'lookback' rounds is above a certain value,
    // predict it will be above threshold. This is a very basic example.
    const avgMultiplier = mean(multipliers);
    const predictedProb = avgMultiplier > 1.5 ? 0.8 : 0.3; // Example logic

    return Promise.resolve({
        prediction: predictedProb >= 0.5 ? `>= ${threshold}x` : `< ${threshold}x`,
        probability: predictedProb,
        confidence: predictedProb, // Using probability as confidence for simplicity
        disclaimer: "For only Ibra. educational purposes only. Not guaranteed. Do not use on real-money games."
    });
}

async function getStats(n = 200) {
    console.log(`Getting stats for last ${n} rounds...`);
    const rounds = getLatestRounds(n);

    if (rounds.length === 0) {
        return { average: 0, max: 0, min: 0, count: 0, stdDev: 0, median: 0, disclaimer: "For only Ibra. educational purposes only. Not guaranteed. Do not use on real-money games." };
    }

    const multipliers = rounds.map(r => r.multiplier);

    const average = mean(multipliers);
    const max = Math.max(...multipliers);
    const min = Math.min(...multipliers);
    const stdDev = std(multipliers);
    const medianVal = median(multipliers);

    return Promise.resolve({
        average: parseFloat(average.toFixed(2)),
        max: parseFloat(max.toFixed(2)),
        min: parseFloat(min.toFixed(2)),
        stdDev: parseFloat(stdDev.toFixed(2)),
        median: parseFloat(medianVal.toFixed(2)),
        count: rounds.length,
        disclaimer: "For only Ibra. educational purposes only. Not guaranteed. Do not use on real-money games."
    });
}

module.exports = {
    trainModel,
    predictNextMultiplier,
    getStats
};

