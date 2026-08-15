export const engToBnDigits: Record<string, string> = {
  '0': '০', '1': '১', '2': '২', '3': '৩', '4': '৪',
  '5': '৫', '6': '৬', '7': '৭', '8': '৮', '9': '৯'
};

export function translateToBengaliText(text: string): string {
  if (!text) return '';
  let str = text.trim();

  // Direct Time Slot translations
  if (str === 'Morning') return 'সকাল';
  if (str === 'Afternoon') return 'দুপুর';
  if (str === 'Evening') return 'বিকাল';
  if (str === 'Night') return 'রাত';

  let lower = str.toLowerCase();

  // Common Brand and Generic Medicine Names
  lower = lower
    .replace(/\bnapa\b/g, 'নাপা')
    .replace(/\bextra\b/g, 'এক্সট্রা')
    .replace(/\bplus\b/g, 'প্লাস')
    .replace(/\bmax\b/g, 'ম্যাক্স')
    .replace(/\bseclo\b/g, 'সেকলো')
    .replace(/\bmonas\b/g, 'মোনাস')
    .replace(/\bsergel\b/g, 'সারজেল')
    .replace(/\becorex\b/g, 'ইকোরেক্স')
    .replace(/\bace\b/g, 'এস')
    .replace(/\bpantonix\b/g, 'প্যান্টোনিক্স')
    .replace(/\bfinix\b/g, 'ফিনিক্স')
    .replace(/\bciprocin\b/g, 'সিপ্রোসিন')
    .replace(/\bamodis\b/g, 'অ্যামোডিস')
    .replace(/\bazithromycin\b/g, 'অ্যাজিথ্রোমাইসিন')
    .replace(/\bparacetamol\b/g, 'প্যারাসিটামল')
    .replace(/\binsulin\b/g, 'ইনসুলিন')
    .replace(/\bcalbo\b/g, 'ক্যালবো')
    .replace(/\bd3\b/g, 'ডি৩')
    .replace(/\bhistacin\b/g, 'হিস্টাসিন')
    .replace(/\balatrol\b/g, 'অ্যালাট্রল')
    .replace(/\bfexo\b/g, 'ফেক্সো')
    .replace(/\brenova\b/g, 'রেনোভা');

  // Instructions & Meals
  lower = lower
    .replace(/take with water/g, 'পানির সাথে সেবন করুন')
    .replace(/with water/g, 'পানির সাথে')
    .replace(/after meal/g, 'খাবার পর')
    .replace(/before meal/g, 'খাবার আগে')
    .replace(/after dinner/g, 'রাতের খাবারের পর')
    .replace(/before dinner/g, 'রাতের খাবারের আগে')
    .replace(/after lunch/g, 'দুপুরের খাবারের পর')
    .replace(/before lunch/g, 'দুপুরের খাবারের আগে')
    .replace(/after breakfast/g, 'সকালের নাস্তার পর')
    .replace(/before breakfast/g, 'সকালের নাস্তার আগে')
    .replace(/empty stomach/g, 'খালি পেটে')
    .replace(/at bedtime/g, 'ঘুমানোর আগে');

  // Dosage units & Time designations
  lower = lower
    .replace(/\btablets?\b/g, 'ট্যাবলেট')
    .replace(/\bcapsules?\b/g, 'ক্যাপসুল')
    .replace(/\bspoons?\b/g, 'চামচ')
    .replace(/\bpills?\b/g, 'পিল')
    .replace(/\bsyrups?\b/g, 'সিরাপ')
    .replace(/\bpuffs?\b/g, 'পাফ')
    .replace(/\bdrops?\b/g, 'ফোটা')
    .replace(/\binjection\b/g, 'ইনজেকশন')
    .replace(/mg\b/g, ' মিলিগ্রাম')
    .replace(/ml\b/g, ' মিলিলিটার')
    .replace(/\bam\b/g, 'এএম')
    .replace(/\bpm\b/g, 'পিএম')
    .replace(/\bmorning\b/g, 'সকাল')
    .replace(/\bafternoon\b/g, 'দুপুর')
    .replace(/\bevening\b/g, 'বিকাল')
    .replace(/\bnight\b/g, 'রাত');

  // Replace English digits with Bengali digits
  let result = lower.replace(/[0-9]/g, char => engToBnDigits[char] || char);

  // Capitalize any remaining untranslated English words
  result = result.split(' ').map(w => {
    if (/^[a-z]/.test(w)) {
      return w.charAt(0).toUpperCase() + w.slice(1);
    }
    return w;
  }).join(' ');

  return result;
}
