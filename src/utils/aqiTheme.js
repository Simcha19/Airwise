const BANDS = [
  { max: 50, label: "Good", emoji: "😊",
    tips: [["🪟", "Windows", "Great time to open them."], ["🏃", "Exercise", "Go outside, any intensity."], ["😮‍💨", "Mask", "Not needed."]] },
  { max: 100, label: "Moderate", emoji: "😐",
    tips: [["🪟", "Windows", "Fine to keep open."], ["🏃", "Exercise", "Sensitive people should ease up."], ["😷", "Mask", "Optional."]] },
  { max: 150, label: "Unhealthy for sensitive groups", emoji: "😕",
    tips: [["🪟", "Windows", "Close them if you have asthma."], ["🏃", "Exercise", "Keep it light and short."], ["😷", "Mask", "Wear one if you're sensitive."]] },
  { max: 200, label: "Unhealthy", emoji: "😷",
    tips: [["🪟", "Windows", "Keep them closed."], ["🏃", "Exercise", "Move it indoors."], ["😷", "Mask", "Wear an N95 outside."]] },
  { max: 300, label: "Very unhealthy", emoji: "🤢",
    tips: [["🪟", "Windows", "Closed, with a purifier if you have one."], ["🏃", "Exercise", "Skip outdoor activity."], ["😷", "Mask", "N95 whenever you go out."]] },
  { max: Infinity, label: "Hazardous", emoji: "☠️",
    tips: [["🪟", "Windows", "Sealed."], ["🏃", "Exercise", "Stay inside."], ["😷", "Mask", "N95 for any trip outside."]] },
];

export const aqiTheme = (aqi = 0) =>
  BANDS.find((b) => aqi <= b.max) ?? BANDS[BANDS.length - 1];