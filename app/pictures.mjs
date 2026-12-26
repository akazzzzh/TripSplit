// The picture library. Order matters: the first picture whose words appear in the group's name wins,
// so an occasion (a birthday) beats a place (Goa), and a place beats a general word (dinner).
const PICTURES = [
  [
    "wedding",
    "Wedding",
    "Together",
    "wedding shaadi sangeet mehendi haldi engagement reception nikah anniversary bachelorette bachelor",
  ],
  ["birthday", "Birthday", "Together", "birthday bday b-day cake"],
  [
    "festival",
    "Festival",
    "Together",
    "diwali deepavali holi navratri dandiya garba onam pongal puja pooja durga ganesh ganpati rakhi eid lohri festival",
  ],
  [
    "gift",
    "Presents",
    "Together",
    "gift gifts present presents christmas xmas secret santa farewell baby shower",
  ],
  ["football", "Football", "Every week", "football futsal soccer turf fifa"],
  [
    "cricket",
    "Cricket",
    "Every week",
    "cricket ipl nets box cricket world cup",
  ],
  [
    "cinema",
    "Film night",
    "Together",
    "movie movies film cinema imax theatre pvr netflix",
  ],
  [
    "party",
    "Music and parties",
    "Together",
    "concert gig party club clubbing music nh7 sunburn lollapalooza new year nye karaoke",
  ],
  ["camp", "Camping", "Away", "camp camping tent bonfire stargazing"],
  [
    "houseboat",
    "Backwaters",
    "Away",
    "kerala alleppey alappuzha kumarakom backwaters houseboat kochi munnar varkala srinagar dal lake",
  ],
  [
    "coffee",
    "Coffee and brunch",
    "Together",
    "coffee cafe café brunch breakfast chai tea",
  ],
  [
    "groceries",
    "Groceries",
    "Every week",
    "grocery groceries kitchen blinkit supermarket potluck cook",
  ],
  [
    "home",
    "Home",
    "Every week",
    "flat apartment house home rent roommates flatmates room pg hostel villa bills",
  ],
  [
    "krabi",
    "Sea and islands",
    "Away",
    "krabi phuket thailand phi phi andaman havelock vietnam halong palawan philippines island islands koh samui",
  ],
  [
    "snow",
    "Snow",
    "Away",
    "manali gulmarg auli snow ski skiing shimla kashmir switzerland iceland cabin",
  ],
  [
    "ladakh",
    "High mountains",
    "Away",
    "ladakh leh spiti himalaya himalayas nepal everest mountain mountains trek trekking kedarnath kedarkantha sikkim annapurna",
  ],
  [
    "coorg",
    "Green hills",
    "Away",
    "coorg ooty kodaikanal wayanad chikmagalur darjeeling lonavala mahabaleshwar hills hill meghalaya shillong",
  ],
  [
    "desert",
    "Desert",
    "Away",
    "jaisalmer rajasthan desert kutch rann bikaner sahara oman jordan egypt",
  ],
  [
    "oldcity",
    "Old cities",
    "Away",
    "jaipur udaipur jodhpur agra delhi hyderabad lucknow varanasi mysore amritsar istanbul palace fort heritage",
  ],
  [
    "beach",
    "Beach",
    "Away",
    "goa beach gokarna bali maldives pondicherry pondy mauritius sri lanka alibaug surf seaside",
  ],
  [
    "forest",
    "Forest and walks",
    "Away",
    "forest hike hiking walk safari corbett ranthambore jungle kabini waterfall",
  ],
  [
    "city",
    "City",
    "Away",
    "mumbai bombay bangalore bengaluru chennai kolkata pune gurgaon singapore dubai london paris tokyo new york hong kong bangkok city",
  ],
  [
    "train",
    "By train",
    "Getting there",
    "train rail railway eurail konkan metro",
  ],
  [
    "flight",
    "By air",
    "Getting there",
    "flight flights airport fly abroad europe",
  ],
  [
    "road",
    "Road trip",
    "Getting there",
    "road roadtrip drive car petrol fuel cab carpool bike ride",
  ],
  [
    "dinner",
    "Dinner",
    "Together",
    "dinner lunch supper drinks bar pub restaurant date team lunch office friday",
  ],
  ["jetty", "Anything else", "Away", ""],
].map(([id, label, group, words]) => ({ id, label, group, words }));
// two-word entries are written out here because the lists above are split on spaces
const PHRASES = {
  "secret santa": "gift",
  "baby shower": "gift",
  "box cricket": "cricket",
  "world cup": "cricket",
  "new year": "party",
  "dal lake": "houseboat",
  "phi phi": "krabi",
  "koh samui": "krabi",
  "sri lanka": "beach",
  "new york": "city",
  "hong kong": "city",
  "team lunch": "dinner",
};
const LOOSE = new Set([
  "secret",
  "shower",
  "baby",
  "box",
  "world",
  "cup",
  "new",
  "year",
  "dal",
  "lake",
  "phi",
  "koh",
  "sri",
  "york",
  "hong",
  "kong",
  "team",
]);
function pictureFor(name, kind) {
  const n =
    " " +
    String(name || "")
      .toLowerCase()
      .replace(/[’']s\b/g, "")
      .replace(/[^\p{L}\p{N}-]+/gu, " ")
      .trim() +
    " ";
  const hit = new Set();
  for (const k in PHRASES) if (n.includes(" " + k + " ")) hit.add(PHRASES[k]);
  for (const p of PICTURES)
    for (const w of p.words.split(" "))
      if (w && !LOOSE.has(w) && n.includes(" " + w + " ")) hit.add(p.id);
  const first = PICTURES.find((p) => hit.has(p.id));
  return first
    ? { id: first.id, matched: true }
    : {
        id: { home: "home", evening: "dinner" }[kind] || "jetty",
        matched: false,
      };
}
export { PICTURES, PHRASES, LOOSE, pictureFor };

export function groupPicture(group, name = group.name, kind = group.kind) {
  return group.pictureChosen ? group.picture : pictureFor(name, kind).id;
}
