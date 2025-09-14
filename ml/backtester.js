const { getAllRounds } = require("../db");
const { ChartJSNodeCanvas } = require("chartjs-node-canvas");

async function runBacktest(prob_threshold = 0.5, bet = 10, auto_cashout_multiplier = 2.0) {
    console.log(`Running backtest with prob_threshold: ${prob_threshold}, bet: ${bet}, auto_cashout_multiplier: ${auto_cashout_multiplier}`);
    const allRounds = getAllRounds();

    if (allRounds.length === 0) {
        throw new Error("No rounds data available for backtesting.");
    }

    let bankroll = 1000; // Starting bankroll
    let initialBankroll = bankroll;
    let totalTrades = 0;
    let wins = 0;
    let losses = 0;
    let maxDrawdown = 0;
    let currentDrawdown = 0;
    let longestLosingStreak = 0;
    let currentLosingStreak = 0;
    let peakBankroll = bankroll;

    const pnlHistory = [{ round: 0, bankroll: initialBankroll }];

    // Simplified strategy: If a hypothetical model predicts probability > prob_threshold, place a bet.
    // For this simulation, we'll just use a random chance to simulate a model prediction.
    // In a real scenario, this would integrate with a trained ML model.

    for (let i = 0; i < allRounds.length; i++) {
        const round = allRounds[i];
        totalTrades++;

        // Simulate model prediction: 60% chance to predict above threshold
        const modelPredictsHigh = Math.random() < 0.6; 

        if (modelPredictsHigh && Math.random() < prob_threshold) { // Simulate placing a bet based on prediction
            if (round.multiplier >= auto_cashout_multiplier) {
                // Win
                bankroll += bet * (auto_cashout_multiplier - 1); // Profit is (cashout - 1) * bet
                wins++;
                currentLosingStreak = 0;
            } else {
                // Loss
                bankroll -= bet;
                losses++;
                currentLosingStreak++;
                if (currentLosingStreak > longestLosingStreak) {
                    longestLosingStreak = currentLosingStreak;
                }
            }
        }

        // Update peak bankroll and drawdown
        if (bankroll > peakBankroll) {
            peakBankroll = bankroll;
        }
        currentDrawdown = ((peakBankroll - bankroll) / peakBankroll) * 100;
        if (currentDrawdown > maxDrawdown) {
            maxDrawdown = currentDrawdown;
        }
        pnlHistory.push({ round: i + 1, bankroll: bankroll });
    }

    const profit = bankroll - initialBankroll;

    // Generate PnL Chart
    const width = 800; // px
    const height = 400; // px
    const chartJSNodeCanvas = new ChartJSNodeCanvas({ width, height });

    const configuration = {
        type: 'line',
        data: {
            labels: pnlHistory.map(entry => entry.round),
            datasets: [{
                label: 'Bankroll',
                data: pnlHistory.map(entry => entry.bankroll),
                borderColor: 'rgb(75, 192, 192)',
                tension: 0.1,
                fill: false
            }]
        },
        options: {
            responsive: true,
            plugins: {
                title: {
                    display: true,
                    text: 'Backtest PnL History'
                }
            },
            scales: {
                x: {
                    title: {
                        display: true,
                        text: 'Round'
                    }
                },
                y: {
                    title: {
                        display: true,
                        text: 'Bankroll'
                    }
                }
            }
        }
    };

    const imageBuffer = await chartJSNodeCanvas.renderToBuffer(configuration);
    const pnlGraphBase64 = imageBuffer.toString('base64');

    return Promise.resolve({
        summary: {
            initialBankroll: initialBankroll,
            finalBankroll: parseFloat(bankroll.toFixed(2)),
            totalTrades: totalTrades,
            wins: wins,
            losses: losses,
            profit: parseFloat(profit.toFixed(2)),
            maxDrawdown: parseFloat(maxDrawdown.toFixed(2)),
            longestLosingStreak: longestLosingStreak,
            disclaimer: "For only Ibra. educational purposes only. Not guaranteed. Do not use on real-money games."
        },
        pnlGraph: pnlGraphBase64
    });
}

module.exports = {
    runBacktest
};

