ROBO RESCUE — AUTONOMOUS AI DISASTER RESCUE AGENT
CSE 4111 Artificial Intelligence Lab | Experiment 7

WINDOWS OFFLINE DEMO
1. Right-click Robo_Rescue_Source.zip > Extract All.
2. Open the extracted folder and double-click index.html (Chrome or Edge).
3. Select Old Town or Industrial District. Default is trained AI.
4. Click Start AI to watch autonomous evacuation. Pause or Step AI to inspect
   the Q-values. Select Manual for arrow keys/WASD or directional buttons.
   Click an adjacent tile on the map in manual mode if desired.
5. Compare Trained AI with Random Agent. Explore learning & evaluation
   dashboard and use Live Training Lab to train another Q-table in the browser.
   The Python-trained table is unchanged.

PYTHON DEMO
Open CMD in the extracted folder: select the File Explorer address bar,
type cmd and press Enter. Python 3.10+ required, no third-party packages.
    python agent.py --level 1
    python agent.py --level 2
    python agent.py --level 1 --manual

RETRAIN (40,000 episodes per mission, 80,000 total)
    python agent.py --train 40000 --output model.js
Refresh index.html after training. This regenerates the real model and
measured evaluation. Expected run time varies by computer. Run tests:
    python -m unittest -v test_agent

FILES
agent.py       Primary Python reinforcement learning model and CLI simulation
test_agent.py  Unit tests and successful mission verification
model.js       Actual Python-exported learned Q-tables and evaluation
engine.js      Matching environment and interactive browser learning lab
app.js         Game controls, map graphics and charts
index.html     Main graphical interface
style.css      Responsive design
README.txt     Setup and project explanation

AI DESIGN
State = (robot position 0-63, rescued bitmask, carried survivor 0-2, energy).
Action = North, East, South, West. Four actions always selectable; a blocked
action consumes energy and earns a penalty. Each mission ends when both
survivors are evacuated, battery is depleted, or 100 moves are exhausted.
Automatic pickup on reaching a survivor if not already carrying someone;
automatic drop and recharge at base. Charging station also replenishes
battery. Battery must be positive after the movement to use a charger.
All actions cost -1; collision extra -6; fire extra -14 and -2 energy;
pickup +12; evacuation +65; completion +80; low-battery recharge +3
(energy <=6 after movement); battery depletion extra -65; timeout extra -35.
Q = Q + alpha * (reward + gamma * max nextQ - Q); terminal target uses r only.
Alpha .22; gamma .96; epsilon goes from approximately 1 to .08.
Training initial battery randomized 12-18; explicit step cap is a training
truncation, not part of Q-state. Python evaluations use separate seeds.
This is a fixed-map simulation, not a validated real-world rescue robot.
The browser default uses the Python-trained table; its separate training lab
updates a new local Q-table using the same dynamics and update rule.
