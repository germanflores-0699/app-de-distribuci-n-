import { normalize } from "./text";

/**
 * Ciudades de México para "¿Qué ciudad quieres investigar?". Coordenadas del centro (aproximadas);
 * la búsqueda usa un radio en km, así que también entran los municipios conurbados.
 */
export type MxCity = { name: string; state: string; lat: number; lng: number };

/**
 * Países donde se puede buscar. Para agregar Estados Unidos: su lista de ciudades, sus estados
 * y una fuente de comercios (el INEGI solo cubre México; en EE. UU. sirve Google Places,
 * que ya está en lib/places.ts). Los comercios guardan su país en Place.country.
 */
export const COUNTRIES = { MX: "México" } as const;
export type Country = keyof typeof COUNTRIES;

export const MX_CITIES: MxCity[] = [
  { name: "Ciudad de México", state: "Ciudad de México", lat: 19.4326, lng: -99.1332 },
  { name: "Polanco", state: "Ciudad de México", lat: 19.4333, lng: -99.1953 },
  { name: "Roma-Condesa", state: "Ciudad de México", lat: 19.4150, lng: -99.1680 },
  { name: "Coyoacán", state: "Ciudad de México", lat: 19.3467, lng: -99.1617 },
  { name: "Santa Fe", state: "Ciudad de México", lat: 19.3590, lng: -99.2590 },
  { name: "Iztapalapa", state: "Ciudad de México", lat: 19.3574, lng: -99.0671 },
  { name: "Tlalpan", state: "Ciudad de México", lat: 19.2870, lng: -99.1670 },
  { name: "Naucalpan", state: "Estado de México", lat: 19.4785, lng: -99.2396 },
  { name: "Tlalnepantla", state: "Estado de México", lat: 19.5400, lng: -99.1950 },
  { name: "Ecatepec", state: "Estado de México", lat: 19.6018, lng: -99.0507 },
  { name: "Nezahualcóyotl", state: "Estado de México", lat: 19.4006, lng: -99.0148 },
  { name: "Huixquilucan", state: "Estado de México", lat: 19.3600, lng: -99.3500 },
  { name: "Atizapán", state: "Estado de México", lat: 19.5600, lng: -99.2600 },
  { name: "Cuautitlán Izcalli", state: "Estado de México", lat: 19.6460, lng: -99.2110 },
  { name: "Toluca", state: "Estado de México", lat: 19.2826, lng: -99.6557 },
  { name: "Metepec", state: "Estado de México", lat: 19.2510, lng: -99.6040 },
  { name: "Monterrey", state: "Nuevo León", lat: 25.6866, lng: -100.3161 },
  { name: "San Pedro Garza García", state: "Nuevo León", lat: 25.6573, lng: -100.4029 },
  { name: "San Nicolás de los Garza", state: "Nuevo León", lat: 25.7417, lng: -100.3022 },
  { name: "Guadalupe (Nuevo León)", state: "Nuevo León", lat: 25.6775, lng: -100.2597 },
  { name: "Apodaca", state: "Nuevo León", lat: 25.7817, lng: -100.1886 },
  { name: "Santa Catarina", state: "Nuevo León", lat: 25.6733, lng: -100.4580 },
  { name: "García", state: "Nuevo León", lat: 25.8080, lng: -100.5860 },
  { name: "Escobedo", state: "Nuevo León", lat: 25.7930, lng: -100.3150 },
  { name: "Guadalajara", state: "Jalisco", lat: 20.6597, lng: -103.3496 },
  { name: "Zapopan", state: "Jalisco", lat: 20.7214, lng: -103.3918 },
  { name: "Tlaquepaque", state: "Jalisco", lat: 20.6409, lng: -103.2934 },
  { name: "Tonalá", state: "Jalisco", lat: 20.6240, lng: -103.2340 },
  { name: "Tlajomulco", state: "Jalisco", lat: 20.4740, lng: -103.4440 },
  { name: "Puerto Vallarta", state: "Jalisco", lat: 20.6534, lng: -105.2253 },
  { name: "Torreón", state: "Coahuila", lat: 25.5428, lng: -103.4068 },
  { name: "Saltillo", state: "Coahuila", lat: 25.4232, lng: -101.0053 },
  { name: "Monclova", state: "Coahuila", lat: 26.9080, lng: -101.4200 },
  { name: "Piedras Negras", state: "Coahuila", lat: 28.7000, lng: -100.5230 },
  { name: "Ramos Arizpe", state: "Coahuila", lat: 25.5390, lng: -100.9470 },
  { name: "Gómez Palacio", state: "Durango", lat: 25.5611, lng: -103.4983 },
  { name: "Lerdo", state: "Durango", lat: 25.5370, lng: -103.5250 },
  { name: "Durango", state: "Durango", lat: 24.0277, lng: -104.6532 },
  { name: "Puebla", state: "Puebla", lat: 19.0414, lng: -98.2063 },
  { name: "San Andrés Cholula", state: "Puebla", lat: 19.0510, lng: -98.2960 },
  { name: "Tehuacán", state: "Puebla", lat: 18.4617, lng: -97.3928 },
  { name: "Querétaro", state: "Querétaro", lat: 20.5888, lng: -100.3899 },
  { name: "San Juan del Río", state: "Querétaro", lat: 20.3880, lng: -99.9960 },
  { name: "Corregidora", state: "Querétaro", lat: 20.5350, lng: -100.4450 },
  { name: "León", state: "Guanajuato", lat: 21.1221, lng: -101.6827 },
  { name: "Irapuato", state: "Guanajuato", lat: 20.6767, lng: -101.3563 },
  { name: "Celaya", state: "Guanajuato", lat: 20.5222, lng: -100.8122 },
  { name: "Guanajuato", state: "Guanajuato", lat: 21.0190, lng: -101.2574 },
  { name: "San Miguel de Allende", state: "Guanajuato", lat: 20.9144, lng: -100.7452 },
  { name: "Salamanca", state: "Guanajuato", lat: 20.5730, lng: -101.1950 },
  { name: "Aguascalientes", state: "Aguascalientes", lat: 21.8853, lng: -102.2916 },
  { name: "San Luis Potosí", state: "San Luis Potosí", lat: 22.1565, lng: -100.9855 },
  { name: "Ciudad Valles", state: "San Luis Potosí", lat: 21.9890, lng: -99.0140 },
  { name: "Zacatecas", state: "Zacatecas", lat: 22.7709, lng: -102.5832 },
  { name: "Fresnillo", state: "Zacatecas", lat: 23.1750, lng: -102.8680 },
  { name: "Morelia", state: "Michoacán", lat: 19.7060, lng: -101.1950 },
  { name: "Uruapan", state: "Michoacán", lat: 19.4110, lng: -102.0570 },
  { name: "Zamora", state: "Michoacán", lat: 19.9850, lng: -102.2830 },
  { name: "Lázaro Cárdenas", state: "Michoacán", lat: 17.9580, lng: -102.1940 },
  { name: "Colima", state: "Colima", lat: 19.2452, lng: -103.7241 },
  { name: "Manzanillo", state: "Colima", lat: 19.0500, lng: -104.3180 },
  { name: "Tepic", state: "Nayarit", lat: 21.5042, lng: -104.8946 },
  { name: "Nuevo Vallarta", state: "Nayarit", lat: 20.7010, lng: -105.2970 },
  { name: "Cuernavaca", state: "Morelos", lat: 18.9242, lng: -99.2216 },
  { name: "Cuautla", state: "Morelos", lat: 18.8120, lng: -98.9550 },
  { name: "Pachuca", state: "Hidalgo", lat: 20.1011, lng: -98.7591 },
  { name: "Tulancingo", state: "Hidalgo", lat: 20.0850, lng: -98.3630 },
  { name: "Tlaxcala", state: "Tlaxcala", lat: 19.3139, lng: -98.2404 },
  { name: "Apizaco", state: "Tlaxcala", lat: 19.4140, lng: -98.1400 },
  { name: "Veracruz", state: "Veracruz", lat: 19.1738, lng: -96.1342 },
  { name: "Boca del Río", state: "Veracruz", lat: 19.1060, lng: -96.1040 },
  { name: "Xalapa", state: "Veracruz", lat: 19.5438, lng: -96.9102 },
  { name: "Coatzacoalcos", state: "Veracruz", lat: 18.1340, lng: -94.4590 },
  { name: "Córdoba", state: "Veracruz", lat: 18.8840, lng: -96.9260 },
  { name: "Orizaba", state: "Veracruz", lat: 18.8510, lng: -97.1000 },
  { name: "Poza Rica", state: "Veracruz", lat: 20.5330, lng: -97.4590 },
  { name: "Villahermosa", state: "Tabasco", lat: 17.9895, lng: -92.9475 },
  { name: "Oaxaca", state: "Oaxaca", lat: 17.0732, lng: -96.7266 },
  { name: "Puerto Escondido", state: "Oaxaca", lat: 15.8720, lng: -97.0770 },
  { name: "Huatulco", state: "Oaxaca", lat: 15.7680, lng: -96.1350 },
  { name: "Tuxtla Gutiérrez", state: "Chiapas", lat: 16.7516, lng: -93.1161 },
  { name: "San Cristóbal de las Casas", state: "Chiapas", lat: 16.7370, lng: -92.6376 },
  { name: "Tapachula", state: "Chiapas", lat: 14.9050, lng: -92.2630 },
  { name: "Acapulco", state: "Guerrero", lat: 16.8531, lng: -99.8237 },
  { name: "Chilpancingo", state: "Guerrero", lat: 17.5515, lng: -99.5006 },
  { name: "Zihuatanejo", state: "Guerrero", lat: 17.6380, lng: -101.5520 },
  { name: "Mérida", state: "Yucatán", lat: 20.9674, lng: -89.5926 },
  { name: "Valladolid", state: "Yucatán", lat: 20.6890, lng: -88.2010 },
  { name: "Cancún", state: "Quintana Roo", lat: 21.1619, lng: -86.8515 },
  { name: "Playa del Carmen", state: "Quintana Roo", lat: 20.6296, lng: -87.0739 },
  { name: "Tulum", state: "Quintana Roo", lat: 20.2114, lng: -87.4654 },
  { name: "Chetumal", state: "Quintana Roo", lat: 18.5001, lng: -88.2961 },
  { name: "Campeche", state: "Campeche", lat: 19.8301, lng: -90.5349 },
  { name: "Ciudad del Carmen", state: "Campeche", lat: 18.6490, lng: -91.8220 },
  { name: "Tijuana", state: "Baja California", lat: 32.5149, lng: -117.0382 },
  { name: "Mexicali", state: "Baja California", lat: 32.6245, lng: -115.4523 },
  { name: "Ensenada", state: "Baja California", lat: 31.8667, lng: -116.5964 },
  { name: "Rosarito", state: "Baja California", lat: 32.3600, lng: -117.0560 },
  { name: "La Paz", state: "Baja California Sur", lat: 24.1426, lng: -110.3128 },
  { name: "Los Cabos", state: "Baja California Sur", lat: 22.8905, lng: -109.9167 },
  { name: "Hermosillo", state: "Sonora", lat: 29.0729, lng: -110.9559 },
  { name: "Ciudad Obregón", state: "Sonora", lat: 27.4828, lng: -109.9304 },
  { name: "Nogales", state: "Sonora", lat: 31.3086, lng: -110.9422 },
  { name: "Guaymas", state: "Sonora", lat: 27.9180, lng: -110.8990 },
  { name: "Culiacán", state: "Sinaloa", lat: 24.8091, lng: -107.3940 },
  { name: "Mazatlán", state: "Sinaloa", lat: 23.2494, lng: -106.4111 },
  { name: "Los Mochis", state: "Sinaloa", lat: 25.7930, lng: -108.9960 },
  { name: "Chihuahua", state: "Chihuahua", lat: 28.6353, lng: -106.0889 },
  { name: "Ciudad Juárez", state: "Chihuahua", lat: 31.6904, lng: -106.4245 },
  { name: "Delicias", state: "Chihuahua", lat: 28.1910, lng: -105.4710 },
  { name: "Parral", state: "Chihuahua", lat: 26.9320, lng: -105.6660 },
  { name: "Reynosa", state: "Tamaulipas", lat: 26.0508, lng: -98.2979 },
  { name: "Matamoros", state: "Tamaulipas", lat: 25.8697, lng: -97.5027 },
  { name: "Nuevo Laredo", state: "Tamaulipas", lat: 27.4779, lng: -99.5496 },
  { name: "Tampico", state: "Tamaulipas", lat: 22.2331, lng: -97.8611 },
  { name: "Ciudad Victoria", state: "Tamaulipas", lat: 23.7369, lng: -99.1411 },
];

/** Busca una ciudad por nombre, sin importar acentos ni mayúsculas. */
export function findCity(text: string | null | undefined): MxCity | null {
  const q = normalize(text ?? "");
  if (!q) return null;
  return (
    MX_CITIES.find((c) => normalize(c.name) === q) ??
    MX_CITIES.find((c) => normalize(c.name).startsWith(q)) ??
    MX_CITIES.find((c) => normalize(c.name).includes(q)) ??
    null
  );
}
