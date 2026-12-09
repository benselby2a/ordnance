// Earthworks and walls (task 6.C): density, the crushing strength that resists a striker (Rt) and a nose factor k for the
// Poncelet law. EVERY value is an estimate (E): the research found no usable penetration data for brick or sandbags
// (S24 gives only protection rules of thumb: 20 in of sand stops bullets and fragments, 3 ft of earth survives a 155 mm hit).
const E = (v, u, note) => ({ v, u, src: 'EST', conf: 'E', note });
export default {
  brick: { label: 'Brick wall', density: E(1800, 'kg/m3', 'common brick masonry'), rt: E(25, 'MPa', 'crushing resistance of brick and mortar, estimate'), k: E(2, '', 'nose factor, tuned so one 6-pdr AP shot reaches about 0.7 m of brick at 800 m/s'), unit: E(0.23, 'm', 'one 9 in brick wall'), height: E(1.8, 'm', 'wall height') },
  sandbags: { label: 'Sandbag parapet', density: E(1600, 'kg/m3', 'sand in bags'), rt: E(1, 'MPa', 'sand in bags, estimate'), k: E(3, '', 'nose factor, tuned so one 6-pdr AP shot reaches about 1 m of sandbags at 800 m/s'), unit: E(0.3, 'm', 'one bag deep, about 14 in x 26 in bags laid lengthways'), height: E(1.2, 'm', 'parapet height') },
};
