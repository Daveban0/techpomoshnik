const rules = [
  ["wifi", /wifi|вай\s*фай|роутер|wireless/iu],
  ["audio", /звук|громкост|аудио|микрофон|sound|audio|volume|microphone/iu],
  ["battery", /батаре|аккумул|заряд|садится|battery|charg/iu],
  ["notifications", /уведомлен|оповещен|alert|notification/iu],
  ["bluetooth", /bluetooth|блюту|сопряж|pairing/iu],
  ["updates", /обновлен|windows update|updat/iu],
  ["storage", /мало места|свободн.{0,8}мест|память|хранилищ|storage|space/iu],
  ["printing", /принтер|печата|printer|printing/iu],
  ["location", /геолокац|местоположе|location|\bgps\b/iu],
  ["display", /монитор|экран|диспле|screen|display|monitor/iu],
  ["security", /парол|мошеннич|антивирус|password|phishing|antivirus/iu],
];
export const TOPICS = Object.freeze([...rules.map(([topic])=>topic),"other"]);
export function topicForQuery(raw) {
  const lower=String(raw).slice(0,180).trim().toLowerCase();
  const cleaned=lower.replace(/wi[\s\p{Dash_Punctuation}]*fi/gu,"wifi");
  return rules.find(([,pattern])=>pattern.test(cleaned))?.[0] ?? "other";
}
