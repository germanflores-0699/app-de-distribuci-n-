// Datos iniciales: categorías y un directorio de comercios de EJEMPLO (nombres ficticios)
// para probar sin llave de Google Places. Con llave, el directorio real se llena desde el panel.

export const CATEGORIES = [
  {
    slug: "bebidas-funcionales",
    name: "Bebidas funcionales y saludables",
    keywords: "bebida,agua,electrolitos,hidratante,kombucha,jugo,smoothie,energetica,isotonica,alcalina,cold pressed,vitaminas",
    shopTypes: "healthy_market,cafe,gym,sports_club,juice_bar,supermarket",
  },
  {
    slug: "cafe-y-te",
    name: "Café y té",
    keywords: "cafe,grano,molido,espresso,te,tisana,matcha,infusion",
    shopTypes: "cafe,healthy_market,supermarket,bakery",
  },
  {
    slug: "snacks-saludables",
    name: "Snacks saludables",
    keywords: "snack,barra,granola,proteina,keto,sin azucar,nuez,almendra,botana,chips,deshidratado",
    shopTypes: "healthy_market,gym,cafe,supermarket,convenience_store,juice_bar",
  },
  {
    slug: "panaderia-reposteria",
    name: "Panadería y repostería",
    keywords: "pan,galleta,pastel,brownie,reposteria,concha,masa madre,postre",
    shopTypes: "cafe,bakery,supermarket",
  },
  {
    slug: "despensa-gourmet",
    name: "Despensa gourmet",
    keywords: "salsa,mermelada,miel,especias,mole,chile,aderezo,conserva,aceite de oliva,cajeta",
    shopTypes: "supermarket,healthy_market,restaurant",
  },
  {
    slug: "bebidas-alcoholicas",
    name: "Bebidas alcohólicas artesanales",
    keywords: "mezcal,cerveza,vino,tequila,sotol,licor,destilado",
    shopTypes: "bar,restaurant,supermarket",
  },
  {
    slug: "cuidado-personal",
    name: "Cuidado personal natural",
    keywords: "jabon,shampoo,crema,cosmetico,skincare,aceite esencial,desodorante,labial,serum",
    shopTypes: "beauty_salon,healthy_market,boutique",
  },
  {
    slug: "mascotas",
    name: "Productos para mascotas",
    keywords: "perro,gato,mascota,croqueta,premio,arena",
    shopTypes: "pet_store,supermarket",
  },
  {
    slug: "moda-accesorios",
    name: "Moda y accesorios",
    keywords: "playera,ropa,gorra,bolsa,joyeria,arete,collar,tenis,calcetin",
    shopTypes: "boutique",
  },
];

// Comercios de ejemplo: [nombre, tipos, desplazamiento lat, desplazamiento lng, rating, reseñas]
type Row = [string, string, number, number, number, number];

const CDMX: Row[] = [
  ["Mercado Verde Roma (ejemplo)", "healthy_market", 0.0, -0.03, 4.7, 820],
  ["Café Origen Condesa (ejemplo)", "cafe", -0.02, -0.04, 4.6, 540],
  ["Box Funcional Polanco (ejemplo)", "gym", 0.0, -0.06, 4.8, 210],
  ["Club de Pádel Santa Fe (ejemplo)", "sports_club", -0.06, -0.13, 4.5, 330],
  ["Jugos Frescos Del Valle (ejemplo)", "juice_bar", -0.05, -0.04, 4.4, 150],
  ["Súper Orgánico Coyoacán (ejemplo)", "supermarket,healthy_market", -0.08, -0.03, 4.3, 610],
  ["Panadería Masa Madre Juárez (ejemplo)", "bakery,cafe", 0.0, -0.02, 4.7, 980],
  ["Bar Mezcalero Centro (ejemplo)", "bar", 0.003, 0.0, 4.5, 700],
  ["Estética Natural Narvarte (ejemplo)", "beauty_salon", -0.04, -0.02, 4.6, 120],
  ["Tienda de Mascotas Escandón (ejemplo)", "pet_store", -0.03, -0.05, 4.2, 90],
  ["Boutique Diseño Mexicano Roma (ejemplo)", "boutique", -0.015, -0.03, 4.8, 65],
  ["Crossfit Insurgentes (ejemplo)", "gym", -0.06, -0.05, 4.6, 180],
  ["Tiendita de la Esquina Doctores (ejemplo)", "convenience_store", -0.01, -0.01, 4.0, 40],
  ["Restaurante Cocina de Temporada (ejemplo)", "restaurant", -0.02, -0.05, 4.5, 1300],
];

const TORREON: Row[] = [
  ["Healthy Market Campestre (ejemplo)", "healthy_market", 0.01, -0.03, 4.6, 230],
  ["Café de Especialidad Centro (ejemplo)", "cafe", 0.0, 0.002, 4.7, 410],
  ["Gimnasio Hyrox Independencia (ejemplo)", "gym", 0.02, -0.02, 4.5, 140],
  ["Club de Golf Laguna (ejemplo)", "sports_club", -0.03, -0.05, 4.6, 260],
  ["Supermercado Gourmet Torreón (ejemplo)", "supermarket", 0.015, -0.035, 4.4, 900],
  ["Juice Bar Galerías (ejemplo)", "juice_bar", 0.0, -0.045, 4.3, 95],
  ["Panadería Artesanal Torreón Jardín (ejemplo)", "bakery", -0.01, -0.01, 4.6, 300],
  ["Cervecería Lagunera (ejemplo)", "bar,restaurant", 0.005, -0.015, 4.5, 520],
];

function expand(rows: Row[], city: string, state: string, center: { lat: number; lng: number }) {
  return rows.map(([name, types, dLat, dLng, rating, reviews], i) => ({
    source: "seed",
    externalId: `seed-${state}-${i}`,
    name,
    city,
    state,
    address: `${city} (dirección de ejemplo)`,
    lat: center.lat + dLat,
    lng: center.lng + dLng,
    types,
    rating,
    reviews,
  }));
}

export const PLACES = [
  ...expand(CDMX, "Ciudad de México", "CDMX", { lat: 19.4326, lng: -99.1332 }),
  ...expand(TORREON, "Torreón", "Coahuila", { lat: 25.5428, lng: -103.4068 }),
];
