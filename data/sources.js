// The source list. Every source ID used in data/*.js must be listed here;
// data/load.js fails on an unknown ID. Add a source here before using it,
// with enough detail to find it again. Evidence (quotes, page numbers)
// goes in data/research.md.

export default {
  EST: { title: 'Estimate by the build (no source found yet); always confidence E, replaced when research finds a value', type: 'estimate', where: 'docs/tasks.md, task 2.L1' },
  S1: { title: 'Handbook for the Ordnance, QF 6-pr 7 cwt (all marks)', type: 'primary', where: 'The National Archives / Royal Artillery collections' },
  S2: { title: 'Range table for the QF 6-pr 7 cwt', type: 'primary', where: 'The National Archives (WO)' },
  S3: { title: 'Bird & Livingston, WWII Ballistics: Armor and Gunnery', type: 'secondary', where: 'Published' },
  S4: { title: 'I. V. Hogg, British and American Artillery of World War Two', type: 'secondary', where: 'Published' },
  S5: { title: 'Panzer III armour data by version', type: 'secondary', where: 'Tank Museum; Jentz & Doyle, Panzer Tracts' },
  S6: { title: 'Ammunition Pamphlets / Ammunition Notes for 6-pr rounds', type: 'primary', where: 'The National Archives' },
  S7: { title: 'Wikipedia, Ordnance QF 6-pounder (infobox; tertiary)', type: 'tertiary', where: 'https://en.wikipedia.org/w/index.php?title=Ordnance_QF_6-pounder&action=raw' },
  S8: { title: 'Wikipedia Talk:Ordnance QF 6-pounder (post citing Hunnicutt; unreliable)', type: 'tertiary', where: 'https://en.wikipedia.com/wiki/Talk:Ordnance_QF_6-pounder' },
  S9: { title: 'canadiansoldiers.com, 6-pounder Anti-Tank Gun page (data from Illustrated Encyclopedia of 20th Century Weapons and Warfare 1978 p.1117; Henry, Osprey)', type: 'secondary', where: 'https://canadiansoldiers.com/weapons/ordnance/6pounder.htm' },
  S10: { title: 'wwiitanks.co.uk, Ordnance Q.F. 6pdr 7cwt MKIV-V gun data (site-calculated flight times and penetration)', type: 'tertiary', where: 'https://wwiitanks.co.uk/FORM-Gun_Data.php?I=376' },
  S11: { title: 'Wikipedia, Panzer III (wikitext), citing Caruthers 2013 pp.58-59', type: 'tertiary', where: 'https://en.wikipedia.org/w/index.php?title=Panzer_III&action=raw' },
  S12: { title: 'US War Department TM 30-410, Handbook on the British Army (30 Sep 1942)', type: 'secondary', where: 'https://archive.org/stream/TM30-410HandbookOnTheBritishArmy1942/TM30-410HandbookOnTheBritishArmy1942_djvu.txt' },
  S13: { title: 'US War Department FM 23-75, 57-mm Gun, M1 (1944): crew drill, immediate action, sight reticles (US copy of the 6-pdr)', type: 'secondary', where: 'https://archive.org/stream/FM23-75_1944/FM23-75_1944_djvu.txt' },
  S14: { title: 'Office, Chief of Ordnance, Catalog of Standard Ordnance Items, Vol. 2 (1944), 57 mm Antitank Gun M1 on Carriage M1A3 (pp. 157-158) and direct-sighting telescopes (pp. 286, 286A)', type: 'secondary', where: 'https://archive.org/stream/CatalogOfStandardOrdnanceItemsVolume2/Catalog%20of%20Standard%20Ordnance%20Items%2C%20Volume%202_djvu.txt' },
  S15: { title: 'Office, Chief of Ordnance R&D Division, Antitank Artillery (Stahr, ed.), chapter on the 57-mm gun (British 6-pounder in US production)', type: 'secondary', where: 'https://archive.org/stream/AntitankArtileryDevelopment/Antitank%20artilery%20development_djvu.txt' },
  S16: { title: 'US War Department, Antitank Weapons (July 1944), page 57 MM GUN M1 ON CARRIAGE M1A3', type: 'secondary', where: 'https://archive.org/stream/AntitankWeaponJune1944/Antitank%20Weapon%20June%201944_djvu.txt' },
  S17: { title: 'Derived by the build from S7, S12 and S14 (bore area, loading density, expansion ratio, free recoil, firing weight); not a published value', type: 'estimate', where: 'data/research.md, Phase 3 research' },
  S18: { title: 'NDRC Division 2, Summary Technical Report Vol. 1, Effects of Impact and Explosion (1946), ch. 6-7 Terminal ballistics of armor, ch. 8 hypervelocity projectiles (Curtis, pp. 160-190); OCR full text, noisy', type: 'secondary', where: 'https://archive.org/stream/DTIC_AD0221586/DTIC_AD0221586_djvu.txt' },
  S19: { title: 'US War Department TM-E 30-451, Handbook on German Military Forces (1 Mar 1945), Pz.Kpfw. III Models J and M specification (OCR)', type: 'secondary', where: 'https://archive.org/stream/TME-30-4511945/TME-30-4511945_djvu.txt' },
  S20: { title: 'Wikipedia, Ballistic limit (wikitext; TM5-855-1 small-calibre limit-velocity formula)', type: 'tertiary', where: 'https://en.wikipedia.org/w/index.php?title=Ballistic_limit&action=raw' },
  S21: { title: 'Wikipedia, Armour-piercing ammunition, Sloped armour, Krupp armour, Rolled homogeneous armour (wikitext; shatter, cosine rule, ricochet, hardness classes)', type: 'tertiary', where: 'https://en.wikipedia.org/w/index.php?title=Sloped_armour&action=raw' },
  S22: { title: 'Penetration-formula constants (de Marre, Thompson/Krupp) recalled from general literature by the build; not checked against a source', type: 'estimate', where: 'data/research.md, Phase 4 research' },
  S23: { title: 'Wikipedia, Armour-piercing discarding sabot (wikitext; construction and discard)', type: 'tertiary', where: 'https://en.wikipedia.org/w/index.php?title=Armour-piercing_discarding_sabot&action=raw' },
};
