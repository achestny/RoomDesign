/* ============================================================
   RoomDesign – data model
   Entities: Users, Rooms, Styles, Designs, Favorites
   Shared by the app and the ERD page
   ============================================================ */
window.RD = window.RD || {};

/* Values of Designs.status */
RD.STATUS = { PENDING: 'In progress', READY: 'Ready', FAILED: 'Failed' };

/* Room types: the label is shown in the app and also goes into the prompt */
RD.ROOM_TYPES = [
  { label: 'Living room', en: 'living room' },
  { label: 'Bedroom', en: 'bedroom' },
  { label: 'Kitchen', en: 'kitchen' },
  { label: 'Dining room', en: 'dining room' },
  { label: 'Bathroom', en: 'bathroom' },
  { label: "Kids' room", en: "children's bedroom" },
  { label: 'Home office', en: 'home office' }
];

/* Users – no sign-up and no user management in the app: the table holds one built-in user,
   who owns the rooms and the favorites. The entity stays in the data model. */
RD.SEED_USERS = [
  { user_id: 1, full_name: 'Guest', email: 'guest@roomdesign.app' }
];

/* Styles – a fixed table, filled in advance.
   preview_image: preview photo (Unsplash, free license). ai_prompt: the instruction sent to the model. */
const U = id => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=900&q=75`;
RD.STYLES = [
  { style_id: 1, name: 'Scandinavian', preview_image: U('1583847268964-b28dc8f51f92'),
    credit: 'https://unsplash.com/photos/a-living-room-filled-with-furniture-and-a-large-window-OtXADkUh3-I',
    ai_prompt: 'Scandinavian interior style: light oak wood, white and soft grey walls, simple functional furniture, cozy wool and linen textiles, green plants, bright natural light, calm hygge atmosphere' },
  { style_id: 2, name: 'Boho', preview_image: U('1617103996702-96ff29b1c467'),
    credit: 'https://unsplash.com/photos/white-and-brown-living-room-set-85pCvDWDMmI',
    ai_prompt: 'Bohemian (boho) interior style: warm earthy tones, rattan and wicker furniture, macrame wall hangings, layered patterned rugs, many indoor plants, eclectic textiles and cushions' },
  { style_id: 3, name: 'Japanese', preview_image: U('1632790929202-a79cd10d9076'),
    credit: 'https://unsplash.com/photos/a-room-with-a-table-and-rugs-on-the-floor-c6NOIRunSbI',
    ai_prompt: 'Japanese interior style: tatami mats, shoji sliding paper screens, low natural-wood furniture, minimal decor, ikebana, calm neutral palette, serene zen atmosphere' },
  { style_id: 4, name: 'Industrial', preview_image: U('1783990349147-906f62b882c1'),
    credit: 'https://unsplash.com/photos/modern-open-plan-loft-apartment-with-dining-area-and-kitchen-tqCfLSHgaIo',
    ai_prompt: 'Industrial interior style: exposed red brick wall, black metal frames and shelving, concrete-look floor, leather sofa, Edison bulb pendant light, black steel-framed window' },
  { style_id: 5, name: 'Minimalist', preview_image: U('1605774337664-7a846e9cdf17'),
    credit: 'https://unsplash.com/photos/gray-2-seat-sofa-near-brown-wooden-coffee-table-77JACslA8G0',
    ai_prompt: 'Modern minimalist interior style: clean lines, neutral white and beige palette, uncluttered surfaces, a few simple furniture pieces, hidden storage, soft diffused light' },
  { style_id: 6, name: 'Mediterranean', preview_image: U('1788398882568-62c336043c72'),
    credit: 'https://unsplash.com/photos/living-room-with-vaulted-wood-ceiling-H9-YP66hHao',
    ai_prompt: 'Mediterranean interior style: white lime-washed walls, arched openings, terracotta floor tiles, natural linen, olive wood, blue accents, warm sunlight' }
];

/* final_prompt = the style's ai_prompt + the room type. Saved on the design exactly as sent.
   Two templates, one per AI mode:
   - edit (Gemini): the model receives the uploaded photo and edits it, so the prompt says what to keep.
   - text (free tier): the model gets text only, so the prompt pins a realistic room scale. */
RD.PROMPTS = {
  edit: (room, ai) => `Redesign the ${room} in this photo. Keep the same room exactly: same size and proportions, ` +
    `same walls, window and door positions, same ceiling height and the same camera angle. ` +
    `Change only the furniture, finishes, colors, lighting fixtures and decor, in this style: ${ai}. ` +
    `The result must look like a realistic photo of the same room after a makeover.`,
  text: (room, ai) => `Realistic photo of a small, ordinary apartment ${room}, redesigned. Keep a compact, true-to-life room size: ` +
    `about 3 by 4 meters, standard 2.6 meter ceiling, one regular window, furniture at real scale, eye-level camera with a normal lens. ` +
    `${ai}. Not a loft, not a hall, no double-height ceiling, no wide-angle distortion. Natural daylight, highly detailed, realistic proportions.`
};
RD.roomEn = label => (RD.ROOM_TYPES.find(r => r.label === label) || { en: 'room' }).en;
RD.buildPrompt = (roomType, style, mode) => RD.PROMPTS[mode === 'edit' ? 'edit' : 'text'](RD.roomEn(roomType), style.ai_prompt);

RD.IMAGES = {
  hero: { src: 'https://images.unsplash.com/photo-1631679706909-1844bbd07221?auto=format&fit=crop&w=1600&q=75',
    credit: 'https://unsplash.com/photos/a-living-room-filled-with-furniture-and-a-mirror-c0JoR_-2x3E' }
};

/* ---------- Model description for the ERD page ---------- */
RD.SCHEMA = {
  entities: [
    { key: 'users', label: 'Users', single: 'User', color: '#B5735A',
      desc: 'People who use the site.', pk: ['user_id'],
      fields: [
        { key: 'user_id', label: 'user_id' },
        { key: 'full_name', label: 'full_name' },
        { key: 'email', label: 'email' },
        { key: 'created_at', label: 'created_at' }
      ] },
    { key: 'rooms', label: 'Rooms', single: 'Room', color: '#7F8C6E',
      desc: 'The original photo the user uploaded, together with the room type.', pk: ['room_id'],
      fields: [
        { key: 'room_id', label: 'room_id' },
        { key: 'user_id', label: 'user_id', ref: 'users' },
        { key: 'room_type', label: 'room_type' },
        { key: 'image', label: 'image' },
        { key: 'created_at', label: 'created_at' }
      ] },
    { key: 'styles', label: 'Styles', single: 'Style', color: '#A08A5C',
      desc: 'A fixed table filled in advance. Each style has a preview image and the instruction sent to the model.', pk: ['style_id'],
      fields: [
        { key: 'style_id', label: 'style_id' },
        { key: 'name', label: 'name' },
        { key: 'preview_image', label: 'preview_image' },
        { key: 'ai_prompt', label: 'ai_prompt' }
      ] },
    { key: 'designs', label: 'Designs', single: 'Design', color: '#6F6A86',
      desc: 'The AI output. Each record links one room to one style and stores the generated image.', pk: ['design_id'],
      fields: [
        { key: 'design_id', label: 'design_id' },
        { key: 'room_id', label: 'room_id', ref: 'rooms' },
        { key: 'style_id', label: 'style_id', ref: 'styles' },
        { key: 'status', label: 'status', star: true },
        { key: 'final_prompt', label: 'final_prompt', star: true },
        { key: 'image', label: 'image' },
        { key: 'created_at', label: 'created_at' }
      ] },
    { key: 'favorites', label: 'Favorites', single: 'Favorite', color: '#C08B6E',
      desc: 'Designs that users saved, including designs by others from the public gallery. Implements the many-to-many relationship between users and designs.',
      pk: ['user_id', 'design_id'],
      fields: [
        { key: 'user_id', label: 'user_id', ref: 'users' },
        { key: 'design_id', label: 'design_id', ref: 'designs' },
        { key: 'created_at', label: 'created_at' }
      ] }
  ],
  relations: [
    { key: 'r_uploads', label: 'uploads', a: 'users', b: 'rooms', pA: '(0,N)', pB: '(1,1)', card: '1:N',
      part: ['a user uploads 0 to N rooms', 'each room belongs to exactly one user'],
      impl: 'Foreign key user_id in Rooms',
      text: 'A user uploads many rooms; each room belongs to one user' },
    { key: 'r_produces', label: 'produces', a: 'rooms', b: 'designs', pA: '(0,N)', pB: '(1,1)', card: '1:N',
      part: ['a room produces 0 to N designs', 'each design comes from exactly one room'],
      impl: 'Foreign key room_id in Designs',
      text: 'One room can produce many designs, e.g. the same living room in three styles' },
    { key: 'r_applies', label: 'used in', a: 'styles', b: 'designs', pA: '(0,N)', pB: '(1,1)', card: '1:N',
      part: ['a style is used in 0 to N designs', 'each design uses exactly one style'],
      impl: 'Foreign key style_id in Designs',
      text: 'One style is used for many designs' },
    { key: 'r_saves', label: 'saves', a: 'users', b: 'designs', pA: '(0,N)', pB: '(0,N)', card: 'N:M',
      part: ['a user saves 0 to N designs', 'a design is saved by 0 to N users'],
      impl: 'Junction table Favorites, composite primary key (user_id, design_id)',
      attrs: [{ key: 'created_at', label: 'created_at' }],
      text: 'Users and designs are many-to-many; the Favorites table implements it' }
  ]
};
