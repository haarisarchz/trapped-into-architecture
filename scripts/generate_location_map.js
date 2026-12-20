const fs = require('fs');

const raw = JSON.parse(fs.readFileSync('scripts/catalog_locations_current.json', 'utf8'));

// Exact verified architectural locations (City & State/Region) for all 65 buildings
const LOCATION_DATA = {
  "The Getty Center, United States": { city: "Los Angeles", state_region: "California", country: "United States" },
  "Paimio Sanatorium, Finland": { city: "Paimio", state_region: "Southwest Finland", country: "Finland" },
  "Villa Mairea, Finland": { city: "Noormarkku", state_region: "Satakunta", country: "Finland" },
  "MAXXI Museum, Italy": { city: "Rome", state_region: "Lazio", country: "Italy" },
  "IIT Kanpur Campus, India": { city: "Kanpur", state_region: "Uttar Pradesh", country: "India" },
  "Casa Luis Barragán, Mexico": { city: "Mexico City", state_region: "Mexico City", country: "Mexico" },
  "Munich Olympic Stadium Roof, Germany": { city: "Munich", state_region: "Bavaria", country: "Germany" },
  "National Assembly Building of Bangladesh, Bangladesh": { city: "Dhaka", state_region: "Dhaka Division", country: "Bangladesh" },
  "Sendai Mediatheque, Japan": { city: "Sendai", state_region: "Miyagi Prefecture", country: "Japan" },
  "Rolex Learning Center, Switzerland": { city: "Lausanne", state_region: "Vaud", country: "Switzerland" },
  "Therme Vals, Switzerland": { city: "Vals", state_region: "Graubünden", country: "Switzerland" },
  "Champalimaud Centre for the Unknown, Portugal": { city: "Lisbon", state_region: "Lisbon District", country: "Portugal" },
  "IIFM Bhopal, India": { city: "Bhopal", state_region: "Madhya Pradesh", country: "India" },
  "Gandhi Smarak Sangrahalaya, India": { city: "Ahmedabad", state_region: "Gujarat", country: "India" },
  "Amdavad ni Gufa, India": { city: "Ahmedabad", state_region: "Gujarat", country: "India" },
  "Robie House, United States": { city: "Chicago", state_region: "Illinois", country: "United States" },
  "Row House in Sumiyoshi, Japan": { city: "Osaka", state_region: "Osaka Prefecture", country: "Japan" },
  "Chichu Art Museum, Japan": { city: "Naoshima", state_region: "Kagawa Prefecture", country: "Japan" },
  "Hearst Tower, United States": { city: "New York City", state_region: "New York", country: "United States" },
  "HSBC Main Building, Hong Kong": { city: "Hong Kong", state_region: "Hong Kong SAR", country: "Hong Kong" },
  "Bharat Bhavan, India": { city: "Bhopal", state_region: "Madhya Pradesh", country: "India" },
  "Centre for Development Studies, India": { city: "Thiruvananthapuram", state_region: "Kerala", country: "India" },
  "Hall of Nations, India": { city: "New Delhi", state_region: "Delhi (NCT)", country: "India" },
  "Matrimandir, India": { city: "Auroville", state_region: "Tamil Nadu", country: "India" },
  "Yoyogi National Gymnasium, Japan": { city: "Tokyo", state_region: "Tokyo Metropolis", country: "Japan" },
  "The Glass House, United States": { city: "New Canaan", state_region: "Connecticut", country: "United States" },
  "Seagram Building, United States": { city: "New York City", state_region: "New York", country: "United States" },
  "Solomon R. Guggenheim Museum, United States": { city: "New York City", state_region: "New York", country: "United States" },
  "Church of the Light, Japan": { city: "Ibaraki", state_region: "Osaka Prefecture", country: "Japan" },
  "Dancing House, Czech Republic": { city: "Prague", state_region: "Prague", country: "Czech Republic" },
  "Casa Batlló, Spain": { city: "Barcelona", state_region: "Catalonia", country: "Spain" },
  "Casa Milà, Spain": { city: "Barcelona", state_region: "Catalonia", country: "Spain" },
  "Salk Institute for Biological Studies, United States": { city: "La Jolla", state_region: "California", country: "United States" },
  "Kanchanjunga Apartments, India": { city: "Mumbai", state_region: "Maharashtra", country: "India" },
  "Jawahar Kala Kendra, India": { city: "Jaipur", state_region: "Rajasthan", country: "India" },
  "IIM Ahmedabad, India": { city: "Ahmedabad", state_region: "Gujarat", country: "India" },
  "IIM Bangalore, India": { city: "Bengaluru", state_region: "Karnataka", country: "India" },
  "Sangath, India": { city: "Ahmedabad", state_region: "Gujarat", country: "India" },
  "Cathedral of Brasília, Brazil": { city: "Brasília", state_region: "Federal District", country: "Brazil" },
  "TWA Flight Center, United States": { city: "New York City", state_region: "New York", country: "United States" },
  "Elbphilharmonie, Germany": { city: "Hamburg", state_region: "Hamburg", country: "Germany" },
  "Lloyd's Building, United Kingdom": { city: "London", state_region: "England", country: "United Kingdom" },
  "Louvre Abu Dhabi, United Arab Emirates": { city: "Abu Dhabi", state_region: "Emirate of Abu Dhabi", country: "United Arab Emirates" },
  "City of Arts and Sciences, Spain": { city: "Valencia", state_region: "Valencian Community", country: "Spain" },
  "Palace of Assembly, India": { city: "Chandigarh", state_region: "Chandigarh (UT)", country: "India" },
  "Fallingwater, United States": { city: "Mill Run", state_region: "Pennsylvania", country: "United States" },
  "Farnsworth House, United States": { city: "Plano", state_region: "Illinois", country: "United States" },
  "Barcelona Pavilion, Spain": { city: "Barcelona", state_region: "Catalonia", country: "Spain" },
  "Unité d'Habitation, France": { city: "Marseille", state_region: "Provence-Alpes-Côte d'Azur", country: "France" },
  "Chapelle Notre Dame du Haut, France": { city: "Ronchamp", state_region: "Bourgogne-Franche-Comté", country: "France" },
  "Villa Savoye, France": { city: "Poissy", state_region: "Île-de-France", country: "France" },
  "Heydar Aliyev Center, Azerbaijan": { city: "Baku", state_region: "Absheron", country: "Azerbaijan" },
  "Reichstag New German Parliament, Germany": { city: "Berlin", state_region: "Berlin", country: "Germany" },
  "The Oculus, United States": { city: "New York City", state_region: "New York", country: "United States" },
  "CCTV Headquarters, China": { city: "Beijing", state_region: "Beijing Municipality", country: "China" },
  "Gateway Arch, United States": { city: "St. Louis", state_region: "Missouri", country: "United States" },
  "Lotus Temple, India": { city: "New Delhi", state_region: "Delhi (NCT)", country: "India" },
  "The Shard, United Kingdom": { city: "London", state_region: "England", country: "United Kingdom" },
  "Centre Pompidou, France": { city: "Paris", state_region: "Île-de-France", country: "France" },
  "Walt Disney Concert Hall, United States": { city: "Los Angeles", state_region: "California", country: "United States" },
  "Guggenheim Museum Bilbao, Spain": { city: "Bilbao", state_region: "Basque Country", country: "Spain" },
  "Sagrada Família, Spain": { city: "Barcelona", state_region: "Catalonia", country: "Spain" },
  "The Gherkin, United Kingdom": { city: "London", state_region: "England", country: "United Kingdom" },
  "Grand Louvre Pyramid, France": { city: "Paris", state_region: "Île-de-France", country: "France" },
  "Sydney Opera House, Australia": { city: "Sydney", state_region: "New South Wales", country: "Australia" }
};

// Verify all 65 match
let matched = 0;
raw.forEach(r => {
  if (LOCATION_DATA[r.name]) matched++;
  else console.log("Missing match for:", r.name);
});
console.log(`Matched ${matched} of ${raw.length} buildings.`);

fs.writeFileSync('scripts/catalog_location_map.json', JSON.stringify(LOCATION_DATA, null, 2));
console.log("Saved scripts/catalog_location_map.json successfully.");
