/* ============================================================
   RoomDesign – מודל הנתונים
   ישויות: Users, Rooms, Styles, Designs, Favorites
   משותף לאפליקציה ולעמוד ה-ERD
   ============================================================ */
window.RD = window.RD || {};

/* ערכי השדה status בטבלת Designs */
RD.STATUS = { PENDING: 'בתהליך', READY: 'מוכן', FAILED: 'נכשל' };

/* סוגי חדרים: התווית בעברית לתצוגה, והמונח באנגלית נכנס לפרומפט שנשלח למודל */
RD.ROOM_TYPES = [
  { he: 'סלון', en: 'living room' },
  { he: 'חדר שינה', en: 'bedroom' },
  { he: 'מטבח', en: 'kitchen' },
  { he: 'פינת אוכל', en: 'dining room' },
  { he: 'חדר רחצה', en: 'bathroom' },
  { he: 'חדר ילדים', en: "children's bedroom" },
  { he: 'חדר עבודה', en: 'home office' }
];

/* טבלת Styles – טבלה קבועה שממולאת מראש.
   preview_image: תמונת תצוגה (Unsplash, רישיון חופשי). ai_prompt: ההוראה שנשלחת למודל. */
const U = id => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=900&q=75`;
RD.STYLES = [
  { style_id: 1, name: 'סקנדינבי', preview_image: U('1583847268964-b28dc8f51f92'),
    credit: 'https://unsplash.com/photos/a-living-room-filled-with-furniture-and-a-large-window-OtXADkUh3-I',
    ai_prompt: 'Scandinavian interior style: light oak wood, white and soft grey walls, simple functional furniture, cozy wool and linen textiles, green plants, bright natural light, calm hygge atmosphere' },
  { style_id: 2, name: 'בוהו', preview_image: U('1617103996702-96ff29b1c467'),
    credit: 'https://unsplash.com/photos/white-and-brown-living-room-set-85pCvDWDMmI',
    ai_prompt: 'Bohemian (boho) interior style: warm earthy tones, rattan and wicker furniture, macrame wall hangings, layered patterned rugs, many indoor plants, eclectic textiles and cushions' },
  { style_id: 3, name: 'יפני', preview_image: U('1632790929202-a79cd10d9076'),
    credit: 'https://unsplash.com/photos/a-room-with-a-table-and-rugs-on-the-floor-c6NOIRunSbI',
    ai_prompt: 'Japanese interior style: tatami mats, shoji sliding paper screens, low natural-wood furniture, minimal decor, ikebana, calm neutral palette, serene zen atmosphere' },
  { style_id: 4, name: 'תעשייתי', preview_image: U('1783990349147-906f62b882c1'),
    credit: 'https://unsplash.com/photos/modern-open-plan-loft-apartment-with-dining-area-and-kitchen-tqCfLSHgaIo',
    ai_prompt: 'Industrial loft interior style: exposed red brick walls, black metal frames, polished concrete floor, leather furniture, Edison bulb pendant lights, large factory-style windows' },
  { style_id: 5, name: 'מינימליסטי', preview_image: U('1605774337664-7a846e9cdf17'),
    credit: 'https://unsplash.com/photos/gray-2-seat-sofa-near-brown-wooden-coffee-table-77JACslA8G0',
    ai_prompt: 'Modern minimalist interior style: clean lines, neutral white and beige palette, uncluttered open space, a few statement furniture pieces, hidden storage, soft diffused light' },
  { style_id: 6, name: 'ים-תיכוני', preview_image: U('1788398882568-62c336043c72'),
    credit: 'https://unsplash.com/photos/living-room-with-vaulted-wood-ceiling-H9-YP66hHao',
    ai_prompt: 'Mediterranean interior style: white lime-washed walls, arched openings, terracotta floor tiles, natural linen, olive wood, blue accents, warm sunlight' }
];

/* final_prompt = הפרומפט של הסגנון + סוג החדר. נשמר ברשומת ההדמיה כפי שנשלח בפועל. */
RD.PROMPT_PARTS = {
  head: 'Photorealistic interior design photo of a ',
  mid: ', fully redesigned. ',
  tail: '. Wide-angle view, natural daylight, highly detailed, professional architectural photography.'
};
RD.buildPrompt = function (roomType, style) {
  const rt = RD.ROOM_TYPES.find(r => r.he === roomType) || { en: 'room' };
  const P = RD.PROMPT_PARTS;
  return P.head + rt.en + P.mid + style.ai_prompt + P.tail;
};

/* תמונות כלליות באתר */
RD.IMAGES = {
  hero: { src: 'https://images.unsplash.com/photo-1631679706909-1844bbd07221?auto=format&fit=crop&w=1600&q=75',
    credit: 'https://unsplash.com/photos/a-living-room-filled-with-furniture-and-a-mirror-c0JoR_-2x3E' },
  auth: { src: 'https://images.unsplash.com/photo-1771888703723-01d85da1dae1?auto=format&fit=crop&w=1400&q=75',
    credit: 'https://unsplash.com/photos/modern-living-room-with-minimalist-furniture-and-decor-e0oJLc5FYsg' }
};

/* ---------- תיאור המודל לעמוד ה-ERD ---------- */
RD.SCHEMA = {
  entities: [
    { key: 'users', label: 'משתמשים', single: 'משתמש', en: 'Users', color: '#B5735A',
      desc: 'מי שנרשם לאתר.', pk: ['user_id'],
      fields: [
        { key: 'user_id', label: 'מזהה משתמש' },
        { key: 'full_name', label: 'שם מלא' },
        { key: 'email', label: 'אימייל' },
        { key: 'password_hash', label: 'סיסמה מוצפנת' },
        { key: 'created_at', label: 'תאריך הרשמה' }
      ] },
    { key: 'rooms', label: 'חדרים', single: 'חדר', en: 'Rooms', color: '#7F8C6E',
      desc: 'התמונה המקורית שהמשתמש העלה, ולצידה סוג החדר.', pk: ['room_id'],
      fields: [
        { key: 'room_id', label: 'מזהה חדר' },
        { key: 'user_id', label: 'משתמש', ref: 'users' },
        { key: 'room_type', label: 'סוג החדר' },
        { key: 'image', label: 'תמונה מקורית' },
        { key: 'created_at', label: 'תאריך העלאה' }
      ] },
    { key: 'styles', label: 'סגנונות', single: 'סגנון', en: 'Styles', color: '#A08A5C',
      desc: 'טבלה קבועה שממולאת מראש. לכל סגנון תמונת תצוגה וההוראה שנשלחת למודל.', pk: ['style_id'],
      fields: [
        { key: 'style_id', label: 'מזהה סגנון' },
        { key: 'name', label: 'שם הסגנון' },
        { key: 'preview_image', label: 'תמונת תצוגה' },
        { key: 'ai_prompt', label: 'ai_prompt', hl: 'הוראה למודל' }
      ] },
    { key: 'designs', label: 'הדמיות', single: 'הדמיה', en: 'Designs', color: '#6F6A86',
      desc: 'התוצר של ה-AI. כל רשומה מחברת חדר אחד לסגנון אחד ושומרת את התמונה שנוצרה.', pk: ['design_id'],
      fields: [
        { key: 'design_id', label: 'מזהה הדמיה' },
        { key: 'room_id', label: 'חדר', ref: 'rooms' },
        { key: 'style_id', label: 'סגנון', ref: 'styles' },
        { key: 'status', label: 'status', hl: 'סטטוס', star: true },
        { key: 'final_prompt', label: 'final_prompt', hl: 'פרומפט סופי', star: true },
        { key: 'image', label: 'תמונה שנוצרה' },
        { key: 'created_at', label: 'תאריך יצירה' }
      ] },
    { key: 'favorites', label: 'מועדפים', single: 'מועדף', en: 'Favorites', color: '#C08B6E', junction: true,
      desc: 'הדמיות שמשתמשים שמרו, כולל הדמיות של אחרים מהגלריה הציבורית. מממשת את הקשר רבים-לרבים בין משתמשים להדמיות.',
      pk: ['user_id', 'design_id'],
      fields: [
        { key: 'user_id', label: 'משתמש', ref: 'users' },
        { key: 'design_id', label: 'הדמיה', ref: 'designs' },
        { key: 'created_at', label: 'תאריך שמירה' }
      ] }
  ],
  relations: [
    { key: 'r_uploads', label: 'מעלה', a: 'users', b: 'rooms', pA: '(0,N)', pB: '(1,1)', card: '1:N',
      part: ['משתמש מעלה 0 עד N חדרים', 'כל חדר שייך למשתמש אחד בדיוק'],
      impl: 'מפתח זר user_id בטבלת Rooms',
      text: 'משתמש מעלה הרבה חדרים, וכל חדר שייך למשתמש אחד' },
    { key: 'r_produces', label: 'מייצר', a: 'rooms', b: 'designs', pA: '(0,N)', pB: '(1,1)', card: '1:N',
      part: ['מחדר אחד מייצרים 0 עד N הדמיות', 'כל הדמיה נוצרה מחדר אחד בדיוק'],
      impl: 'מפתח זר room_id בטבלת Designs',
      text: 'מחדר אחד אפשר לייצר הרבה הדמיות, למשל אותו סלון בשלושה סגנונות' },
    { key: 'r_serves', label: 'משמש', a: 'styles', b: 'designs', pA: '(0,N)', pB: '(1,1)', card: '1:N',
      part: ['סגנון אחד משמש ל-0 עד N הדמיות', 'כל הדמיה עוצבה בסגנון אחד בדיוק'],
      impl: 'מפתח זר style_id בטבלת Designs',
      text: 'סגנון אחד משמש להרבה הדמיות' },
    { key: 'r_saves', label: 'שומר', a: 'users', b: 'designs', pA: '(0,N)', pB: '(0,N)', card: 'N:M',
      part: ['משתמש שומר 0 עד N הדמיות', 'הדמיה נשמרת אצל 0 עד N משתמשים'],
      impl: 'טבלת קשר Favorites עם מפתח ראשי משולב (user_id, design_id)',
      attrs: [{ key: 'created_at', label: 'תאריך שמירה' }],
      text: 'בין משתמשים להדמיות יש קשר רבים-לרבים, והטבלה Favorites מממשת אותו' }
  ]
};
