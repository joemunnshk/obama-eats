// Only list addresses and booking pages checked against the restaurant's own site.
export const visits: Record<string, { address: string; url: string; checked: string; walkIn?: boolean }> = {
  '1789 Restaurant|Washington': { address: '1226 36th Street NW', url: 'https://www.1789restaurant.com/location/1789-restaurant/', checked: '28 December 2026' },
  'The Coupe|Washington': { address: '3415 11th Street NW', url: 'https://thecoupedc.com/', checked: '28 December 2026', walkIn: true },
  'Thomas Sweet|Washington': { address: '3214 P Street NW', url: 'https://thomassweet.com/location/washington-dc/', checked: '28 December 2026', walkIn: true },
  'Atria|Edgartown': { address: '137 Main Street', url: 'https://www.atriamv.com/location/atria/', checked: '28 December 2026' },
  'MW Restaurant|Honolulu': { address: '888 Kapiolani Boulevard #201', url: 'https://mwrestaurant.com/', checked: '28 December 2026' },
  'La Fontaine de Mars|Paris': { address: '129 rue Saint-Dominique', url: 'https://www.fontaine-de-mars.com/en/', checked: '28 December 2026' },
  'Parkway Bakery and Tavern|New Orleans': { address: '538 Hagan Avenue', url: 'https://parkwaypoorboys.com/', checked: '28 December 2026', walkIn: true },
  'Havana|Bar Harbor': { address: '318 Main Street', url: 'https://www.havanamaine.com/', checked: '28 December 2026' },
  'Blue Duck Tavern|Washington': { address: '1201 24th Street NW', url: 'https://www.blueducktavern.com/location/blue-duck-tavern/', checked: '28 December 2026' },
  'Red Rooster Harlem|New York': { address: '310 Lenox Avenue', url: 'https://www.redroosterharlem.com/reservations', checked: '28 December 2026' },
  'Piccolo Sogno|Chicago': { address: '464 N Halsted Street', url: 'https://piccolosognorestaurant.com/', checked: '28 December 2026' },
}
