// Mock backend for the lobby page. Shapes mirror what the real endpoints will return.
// shortcut: in-memory data with a fake delay; swap each function for an apiClient call when the backend exists.

const delay = (data) => new Promise((resolve) => setTimeout(() => resolve(structuredClone(data)), 150));

const SITE = { name: "DEMO SITE" };

const USER = { username: "freshuser1", balance: 93.5, exposure: 0 };

const TOP_NAV = [
  "Home", "Lottery", "Cricket", "Tennis", "Football", "Table Tennis",
  "Baccarat", "32 Cards", "Teenpatti", "Poker", "Lucky 7",
];

const MENU = {
  racing: ["Horse Racing", "Greyhound Racing"],
  others: [
    { name: "Our Casino", blink: true },
    { name: "Our Virtual", blink: true },
    { name: "Live Casino" },
    { name: "Slot Game" },
    { name: "Fantasy Game" },
  ],
  sports: [
    "Politics", "Cricket", "Football", "Tennis", "Table Tennis", "Badminton", "Esoccer",
    "Basketball", "Volleyball", "Snooker", "Ice Hockey", "E Games", "Futsal", "Handball",
    "Kabaddi", "Golf", "Rugby League", "Boxing", "Beach Volleyball", "Mixed Martial Arts",
    "MotoGP", "Chess", "Cycling", "Motorbikes", "Athletics", "Basketball 3X3", "Sumo",
    "Virtual sports", "Motor Sports", "Baseball", "Rugby Union", "Darts", "American Football",
    "Soccer", "Esports", "Boat Racing", "Wrestling",
  ],
};

// `launch: true` marks our own game, which opens through the existing validate flow.
const CRASH_GAMES = [
  { id: 1, name: "Aviator", launch: true, colors: ["#3a0000", "#e40539"] },
  { id: 2, name: "Diamond Crash", colors: ["#06155c", "#2f6bff"] },
  { id: 3, name: "Sky Rush", colors: ["#1a0707", "#a11414"] },
  { id: 4, name: "Rocket X", colors: ["#111", "#d6c400"] },
  { id: 5, name: "Train Run", colors: ["#5a2c0a", "#e8a04a"] },
  { id: 6, name: "Jet Crash", colors: ["#7a0000", "#ff2a2a"] },
  { id: 7, name: "Chicken Cross", colors: ["#6b2b00", "#f2a20c"] },
  { id: 8, name: "Color Prediction", colors: ["#1b0033", "#00c853"] },
  { id: 9, name: "Mines", colors: ["#0a2d8f", "#2f7bff"] },
  { id: 10, name: "Mini Roulette", colors: ["#0c3b17", "#1d8a3a"] },
  { id: 11, name: "Lucky Wheel", colors: ["#063b1a", "#18a34a"] },
  { id: 12, name: "Cricket Crash", colors: ["#062e1a", "#29a35a"] },
  { id: 13, name: "Propeller", colors: ["#0e1a14", "#2c5b48"] },
  { id: 14, name: "Aviation", colors: ["#0b0b0b", "#b8860b"] },
  { id: 15, name: "Crash Evolution", colors: ["#2a0a5c", "#e0407a"] },
  { id: 16, name: "Crash Single", colors: ["#3a0a6b", "#ff5fa8"] },
  { id: 17, name: "Multiplayer", colors: ["#3a5a9a", "#f29a1a"] },
  { id: 18, name: "Crash Bonus", colors: ["#050a2a", "#2a3a9a"] },
  { id: 19, name: "Go Rush", colors: ["#050a2a", "#e04a2a"] },
  { id: 20, name: "Limbo", colors: ["#050a2a", "#3a6aff"] },
];

export const getSite = () => delay(SITE);
export const getUserData = () => delay(USER);
export const getTopNav = () => delay(TOP_NAV);
export const getMenu = () => delay(MENU);
export const getCrashGames = () => delay(CRASH_GAMES);
