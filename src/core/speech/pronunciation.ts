/**
 * Natural Pronunciation Preprocessor for English, Hindi, and Marathi Speech Output
 */
import type { LanguageCode } from '../i18n/translations';

export function formatSpeechText(rawText: string, language: LanguageCode): string {
  if (!rawText) return '';

  let text = rawText
    .replaceAll('•', ', ')
    .replaceAll('→', ', ')
    .replaceAll('—', ', ')
    .replace(/\s+/g, ' ')
    .trim();

  if (language === 'en') {
    text = text
      .replace(/(\d+)\s*[–-]\s*(\d+)\s*cm/gi, '$1 to $2 centimeters')
      .replace(/(\d+)\s*cm/gi, '$1 centimeters')
      .replace(/(\d+)\s*[–-]\s*(\d+)\s*m\b/gi, '$1 to $2 meters')
      .replace(/(\d+)\s*s\b/gi, '$1 seconds')
      .replace(/\bdB\b/gi, 'decibels')
      .replace(/\bsec\b/gi, 'seconds')
      .replace(/"Ahhh\.{0,3}"/gi, 'Aaaah')
      .replace(/"Aaa\.{0,3}"/gi, 'Aaaah')
      .replace(/\//g, ' or ');
  } else if (language === 'hi') {
    text = text
      .replace(/(\d+)\s*[–-]\s*(\d+)\s*सेमी/gi, '$1 से $2 सेंटीमीटर')
      .replace(/(\d+)\s*सेमी/gi, '$1 सेंटीमीटर')
      .replace(/(\d+)\s*[–-]\s*(\d+)\s*मीटर/gi, '$1 से $2 मीटर')
      .replace(/(\d+)\s*s\b/gi, '$1 सेकंड')
      .replace(/\bdB\b/gi, 'डेसिबल')
      .replace(/"आआआ\.{0,3}"/g, 'आआआ')
      .replace(/\//g, ' या ');
  } else if (language === 'mr') {
    text = text
      .replace(/([०-९\d]+)\s*[–-]\s*([०-९\d]+)\s*सेंमी/gi, '$1 ते $2 सेंटीमीटर')
      .replace(/([०-९\d]+)\s*सेंमी/gi, '$1 सेंटीमीटर')
      .replace(/([०-९\d]+)\s*[–-]\s*([०-९\d]+)\s*मीटर/gi, '$1 ते $2 मीटर')
      .replace(/(\d+)\s*s\b/gi, '$1 सेकंद')
      .replace(/\bdB\b/gi, 'डेसिबल')
      .replace(/"आआआ\.{0,3}"/g, 'आआआ')
      .replace(/\//g, ' किंवा ');
  }

  return text.replace(/,\s*,+/g, ', ').trim();
}
