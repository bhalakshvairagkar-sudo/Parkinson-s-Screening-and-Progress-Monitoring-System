/**
 * Natural Pronunciation Preprocessor & Sentence Chunking
 * for English, Hindi, and Marathi Speech Output
 */
import type { LanguageCode } from '../i18n/translations';

export function formatSpeechText(rawText: string, language: LanguageCode): string {
  if (!rawText) return '';

  let text = rawText
    .replaceAll('•', ', ')
    .replaceAll('→', ', ')
    .replaceAll('—', ', ')
    .replaceAll('–', '-')
    .replace(/\s+/g, ' ')
    .trim();

  if (language === 'en') {
    text = text
      .replace(/(\d+)\s*[-]\s*(\d+)\s*cm\b/gi, '$1 to $2 centimeters')
      .replace(/(\d+)\s*cm\b/gi, '$1 centimeters')
      .replace(/(\d+)\s*[-]\s*(\d+)\s*m\b/gi, '$1 to $2 meters')
      .replace(/(\d+)\s*[-]\s*(\d+)\s*s\b/gi, '$1 to $2 seconds')
      .replace(/(\d+)\s*s\b/gi, '$1 seconds')
      .replace(/(\d+(?:\.\d+)?)\s*Hz\b/gi, '$1 hertz')
      .replace(/\b(\d+)\s*[-]\s*(\d+)\s*Hz\b/gi, '$1 to $2 hertz')
      .replace(/\bHz\b/gi, 'hertz')
      .replace(/\bdB\b/gi, 'decibels')
      .replace(/\bms\b/gi, 'milliseconds')
      .replace(/\bpx\b/gi, 'pixels')
      .replace(/\bsec\b/gi, 'seconds')
      .replace(/\bBPM\b/g, 'beats per minute')
      .replace(/\bSNR\b/g, 'signal to noise ratio')
      .replace(/\bHNR\b/g, 'harmonics to noise ratio')
      .replace(/\bF0\b/g, 'fundamental pitch')
      .replace(/\b3D\b/gi, '3 D')
      .replace(/(\d+(?:\.\d+)?)\s*%/g, '$1 percent')
      .replace(/(\d+(?:\.\d+)?)\s*°/g, '$1 degrees')
      .replace(/(\d+)\s*\/\s*(\d+)/g, '$1 out of $2')
      .replace(/<\s*(\d+(?:\.\d+)?)/g, 'less than $1')
      .replace(/>\s*(\d+(?:\.\d+)?)/g, 'greater than $1')
      .replace(/"Ahhh\.{0,3}"/gi, 'Aaaah')
      .replace(/"Aaa\.{0,3}"/gi, 'Aaaah')
      .replace(/\//g, ' or ');
  } else if (language === 'hi') {
    text = text
      .replace(/([०-९\d]+)\s*[-]\s*([०-९\d]+)\s*सेमी/gi, '$1 से $2 सेंटीमीटर')
      .replace(/([०-९\d]+)\s*सेमी/gi, '$1 सेंटीमीटर')
      .replace(/([०-९\d]+)\s*[-]\s*([०-९\d]+)\s*मीटर/gi, '$1 से $2 मीटर')
      .replace(/([०-९\d]+)\s*s\b/gi, '$1 सेकंड')
      .replace(/\b(\d+(?:\.\d+)?)\s*Hz\b/gi, '$1 हर्ट्ज़')
      .replace(/\bHz\b/gi, 'हर्ट्ज़')
      .replace(/\bdB\b/gi, 'डेसिबल')
      .replace(/\b3D\b/gi, 'थ्री डी')
      .replace(/([०-९\d]+(?:\.[०-९\d]+)?)\s*%/g, '$1 प्रतिशत')
      .replace(/(\d+)\s*\/\s*(\d+)/g, '$2 में से $1')
      .replace(/"आआआ\.{0,3}"/g, 'आआआ')
      .replace(/\//g, ' या ');
  } else if (language === 'mr') {
    text = text
      .replace(/([०-९\d]+)\s*[-]\s*([०-९\d]+)\s*सेंमी/gi, '$1 ते $2 सेंटीमीटर')
      .replace(/([०-९\d]+)\s*सेंमी/gi, '$1 सेंटीमीटर')
      .replace(/([०-९\d]+)\s*[-]\s*([०-९\d]+)\s*मीटर/gi, '$1 ते $2 मीटर')
      .replace(/([०-९\d]+)\s*s\b/gi, '$1 सेकंद')
      .replace(/\b(\d+(?:\.\d+)?)\s*Hz\b/gi, '$1 हर्ट्झ')
      .replace(/\bHz\b/gi, 'हर्ट्झ')
      .replace(/\bdB\b/gi, 'डेसिबल')
      .replace(/\b3D\b/gi, 'थ्री डी')
      .replace(/([०-९\d]+(?:\.[०-९\d]+)?)\s*%/g, '$1 टक्के')
      .replace(/(\d+)\s*\/\s*(\d+)/g, '$2 पैकी $1')
      .replace(/"आआआ\.{0,3}"/g, 'आआआ')
      .replace(/\//g, ' किंवा ');
  }

  return text
    .replace(/\s+([,.;?!।])/g, '$1')
    .replace(/,\s*,+/g, ', ')
    .replace(/\.\s*\.+/g, '. ')
    .trim();
}

/**
 * Splits long speech text cleanly on sentence/clause boundaries (<= maxChars)
 * to prevent Chromium/Android Web Speech API ~15s long-utterance stalls and cutoffs.
 */
export function splitSpeechChunks(formattedText: string, maxChars = 175): string[] {
  const cleaned = formattedText.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  if (cleaned.length <= maxChars) return [cleaned];

  const sentenceUnits = cleaned
    .split(/(?<=[.?!।])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  let current = '';

  const pushCurrent = () => {
    if (current.trim()) {
      chunks.push(current.trim());
      current = '';
    }
  };

  for (const unit of sentenceUnits) {
    if (unit.length <= maxChars) {
      if (!current) {
        current = unit;
      } else if (current.length + 1 + unit.length <= maxChars) {
        current = `${current} ${unit}`;
      } else {
        pushCurrent();
        current = unit;
      }
      continue;
    }

    // Break very long sentences on commas/semicolons cleanly
    pushCurrent();
    const subClauses = unit.split(/(?<=[,;:])\s+/).filter(Boolean);
    for (const clause of subClauses) {
      if (clause.length <= maxChars) {
        if (!current) {
          current = clause;
        } else if (current.length + 1 + clause.length <= maxChars) {
          current = `${current} ${clause}`;
        } else {
          pushCurrent();
          current = clause;
        }
      } else {
        pushCurrent();
        const words = clause.split(/\s+/);
        for (const word of words) {
          if (!current) {
            current = word;
          } else if (current.length + 1 + word.length <= maxChars) {
            current = `${current} ${word}`;
          } else {
            pushCurrent();
            current = word;
          }
        }
      }
    }
    pushCurrent();
  }

  pushCurrent();
  return chunks;
}
