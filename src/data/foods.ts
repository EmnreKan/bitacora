import type { Nutrients } from "./nutrients";

export type FoodState = "crudo" | "cocido" | "listo" | "platillo";
export interface Serving { label: string; g: number }
export interface Food {
  id: string;
  name: string;
  brand?: string;
  category: string;
  state: FoodState;
  unit: "g" | "ml";
  /** Valores por 100 g o 100 ml */
  per100: Nutrients;
  servings: Serving[];
  aliases?: string;
  /** estimado: base de referencia o receta; etiqueta: capturado de una etiqueta o Open Food Facts */
  quality: "estimado" | "etiqueta";
  source: "base" | "receta" | "propio" | "off";
  ingredients?: { foodId: string; g: number }[];
}

// Orden de columnas: kcal, proteína, carbohidratos, grasa, fibra, azúcares, sodio(mg), calcio(mg), hierro(mg), potasio(mg), magnesio(mg), vitC(mg), vitD(µg), B12(µg), EPA(mg), DHA(mg)
// Valores aproximados por 100 g tomados de tablas de composición de referencia (USDA FoodData Central / SMAE), redondeados.
const COLS = ["kcal", "protein", "carbs", "fat", "fiber", "sugar", "sodium", "calcium", "iron", "potassium", "magnesium", "vitC", "vitD", "vitB12", "epa", "dha"] as const;
function n(s: string): Nutrients {
  const parts = s.split(",").map((x) => x.trim());
  const out: Nutrients = {};
  parts.forEach((p, i) => { if (p !== "" && p !== "-") (out as Record<string, number>)[COLS[i]] = Number(p); });
  return out;
}
type Row = [id: string, name: string, cat: string, state: FoodState, values: string, servings: [string, number][], aliases?: string, unit?: "g" | "ml"];

const ROWS: Row[] = [
  // Pollo y aves
  ["pechuga-cruda", "Pechuga de pollo", "Pollo", "crudo", "120,22.5,0,2.6,0,0,45,5,0.4,370,28,0,0,0.2", [["1 pieza (200 g)", 200], ["100 g", 100]], "pechuga sin piel"],
  ["pechuga-cocida", "Pechuga de pollo a la plancha", "Pollo", "cocido", "165,31,0,3.6,0,0,74,15,1,256,29,0,0,0.3", [["1 filete (150 g)", 150], ["100 g", 100]], "pechuga asada pollo asado deshebrado hervido"],
  ["muslo-crudo", "Muslo de pollo sin piel", "Pollo", "crudo", "121,19.7,0,4.1,0,0,86,8,0.8,240,22,0,0,0.4", [["1 pieza (120 g)", 120]], "pierna"],
  ["muslo-cocido", "Muslo de pollo sin piel", "Pollo", "cocido", "195,25,0,10.5,0,0,95,12,1.3,270,24,0,0.1,0.4", [["1 pieza (100 g)", 100]], "pierna asada"],
  ["pierna-piel", "Pierna con muslo con piel", "Pollo", "cocido", "230,24,0,14,0,0,90,12,1.2,230,21,0,0.1,0.3", [["1 pieza (130 g)", 130]], "pieza de pollo rostizado"],
  ["huevo", "Huevo", "Huevo", "crudo", "143,12.6,0.7,9.5,0,0.4,142,56,1.8,138,12,0,2,0.9", [["1 pieza (50 g)", 50], ["2 piezas", 100]], "huevo entero estrellado cocido"],
  ["clara", "Clara de huevo", "Huevo", "crudo", "52,10.9,0.7,0.2,0,0.7,166,7,0.1,163,11,0,0,0.1", [["1 clara (33 g)", 33]], "claras"],
  // Res y cerdo
  ["res-cruda", "Bistec de res", "Carnes", "crudo", "150,21,0,7,0,0,60,10,2.3,330,21,0,0.1,2", [["1 bistec (150 g)", 150]], "bistek res magra"],
  ["res-cocida", "Bistec de res asado", "Carnes", "cocido", "205,29,0,9.5,0,0,65,12,3,360,24,0,0.1,2.6", [["1 bistec (120 g)", 120]], "carne asada bistek"],
  ["molida-cocida", "Carne molida de res 80/20", "Carnes", "cocido", "272,27,0,17.4,0,0,91,28,2.6,320,21,0,0.1,2.6", [["1 taza (150 g)", 150]], "molida"],
  ["arrachera", "Arrachera", "Carnes", "cocido", "230,27,0,13,0,0,70,10,2.5,350,23,0,0.1,2.5", [["1 porción (150 g)", 150]]],
  ["cerdo-cocido", "Lomo o chuleta de cerdo", "Carnes", "cocido", "200,28,0,9,0,0,60,10,0.9,400,26,0.5,0.5,0.6", [["1 chuleta (130 g)", 130]], "chuleta cerdo"],
  ["carnitas", "Carnitas", "Carnes", "cocido", "320,25,0,24,0,0,400,15,1.2,330,20,0,0.5,0.6", [["100 g", 100]], "maciza"],
  ["pastor", "Carne al pastor", "Carnes", "cocido", "230,22,3,15,0.5,1.5,600,15,1.5,350,22,1,0.3,0.6", [["100 g", 100]], "trompo"],
  ["suadero", "Suadero", "Carnes", "cocido", "300,20,0,24,0,0,350,10,2,280,18,0,0.1,2", [["100 g", 100]]],
  ["barbacoa", "Barbacoa", "Carnes", "cocido", "210,26,0,11,0,0,350,15,2.5,300,20,0,0.1,2.4", [["100 g", 100]], "borrego"],
  ["jamon-pavo", "Jamón de pavo", "Carnes", "listo", "110,16,3,3.5,0,1,1000,10,0.8,250,18,0,0,0.3", [["2 rebanadas (40 g)", 40]], "jamon"],
  ["salchicha", "Salchicha de pavo", "Carnes", "listo", "220,12,4,17,0,1.5,900,60,1.2,160,14,0,0,0.6", [["1 pieza (40 g)", 40]]],
  ["chorizo", "Chorizo", "Carnes", "cocido", "455,24,2,38,0,0,1235,10,1.5,350,18,0,0.5,1", [["50 g", 50]]],
  ["chicharron", "Chicharrón de cerdo", "Carnes", "listo", "544,61,0,31,0,0,1818,30,0.9,130,10,0,0,0.6", [["30 g", 30]]],
  // Pescados y mariscos
  ["atun-agua", "Atún en agua (drenado)", "Mar", "listo", "116,25.5,0,0.8,0,0,340,11,1.5,237,27,0,1.7,2.5,47,197", [["1 lata (100 g)", 100]], "atun lata"],
  ["tilapia", "Filete de tilapia", "Mar", "cocido", "128,26,0,2.7,0,0,56,14,0.7,380,34,0,3.7,1.9,5,130", [["1 filete (130 g)", 130]], "pescado mojarra"],
  ["salmon", "Salmón", "Mar", "cocido", "206,22,0,12,0,0,61,15,0.3,384,30,3.7,13,3.2,690,1460", [["1 filete (120 g)", 120]]],
  ["sardina", "Sardina en tomate", "Mar", "listo", "185,20.9,0.5,10.4,0,0.5,413,240,2.5,340,35,0,4.8,8,531,864", [["1 lata chica (155 g)", 155]], "sardinas"],
  ["camaron", "Camarón", "Mar", "cocido", "99,24,0.2,0.3,0,0,111,71,0.5,170,35,0,0,1.2,15,15", [["1 porción (120 g)", 120]], "camarones"],
  // Lácteos
  ["leche-entera", "Leche entera", "Lácteos", "listo", "61,3.2,4.8,3.3,0,5,43,113,0,132,10,0,1.3,0.45", [["1 vaso (250 ml)", 250]], "leche", "ml"],
  ["leche-light", "Leche descremada", "Lácteos", "listo", "35,3.4,5,0.1,0,5,42,122,0,156,11,0,1.2,0.5", [["1 vaso (250 ml)", 250]], "leche light deslactosada", "ml"],
  ["yogur-griego", "Yogur griego natural", "Lácteos", "listo", "59,10.2,3.6,0.4,0,3.2,36,110,0.1,141,11,0,0,0.75", [["1 vaso (150 g)", 150]], "yogurt"],
  ["yogur-bebible", "Yogur bebible", "Lácteos", "listo", "80,2.8,13,1.6,0,12,45,100,0,140,10,0,0,0.3", [["1 botella (250 ml)", 250]], "yogurt para beber", "ml"],
  ["panela", "Queso panela", "Lácteos", "listo", "250,18,3,18,0,1,600,500,0.2,100,20,0,0.2,0.8", [["50 g", 50]]],
  ["oaxaca", "Queso Oaxaca", "Lácteos", "listo", "330,24,2,25,0,1,600,600,0.3,90,22,0,0.3,1", [["50 g", 50]], "quesillo"],
  ["fresco", "Queso fresco", "Lácteos", "listo", "300,18,3,24,0,1,750,600,0.2,120,20,0,0.3,0.8", [["30 g", 30]]],
  ["cottage", "Queso cottage", "Lácteos", "listo", "98,11,3.4,4.3,0,2.7,364,83,0.1,104,8,0,0.1,0.4", [["½ taza (110 g)", 110]]],
  ["manchego", "Queso manchego", "Lácteos", "listo", "380,25,1,30,0,0.5,650,700,0.3,100,28,0,0.4,1.2", [["30 g", 30]]],
  ["crema", "Crema", "Lácteos", "listo", "290,2.5,3,30,0,3,40,80,0,100,8,0,0.3,0.2", [["1 cucharada (15 g)", 15]], "crema acida"],
  // Leguminosas
  ["frijol-crudo", "Frijol negro seco", "Leguminosas", "crudo", "341,21.6,62.4,1.4,15.5,2.1,5,123,5,1483,171,0,0,0", [["½ taza (90 g)", 90]], "frijol"],
  ["frijol-cocido", "Frijoles de olla (con sal)", "Leguminosas", "cocido", "132,8.9,23.7,0.5,8.7,0.3,237,27,2.1,355,70,0,0,0", [["1 taza (170 g)", 170], ["½ taza (85 g)", 85]], "frijol cocido negro salado"],
  ["frijol-cocido-sin-sal", "Frijoles de olla (sin sal)", "Leguminosas", "cocido", "132,8.9,23.7,0.5,8.7,0.3,1,27,2.1,355,70,0,0,0", [["1 taza (170 g)", 170], ["½ taza (85 g)", 85]], "frijol cocido negro sin sal"],
  ["refritos", "Frijoles refritos", "Leguminosas", "cocido", "150,6,17,6.5,6,0.5,400,40,1.8,350,45,0,0,0", [["½ taza (120 g)", 120]]],
  ["lenteja", "Lentejas", "Leguminosas", "cocido", "116,9,20,0.4,7.9,1.8,240,19,3.3,369,36,1.5,0,0", [["1 taza (200 g)", 200]], "sopa de lentejas"],
  ["garbanzo", "Garbanzos", "Leguminosas", "cocido", "164,8.9,27.4,2.6,7.6,4.8,7,49,2.9,291,48,1.3,0,0", [["1 taza (165 g)", 165]]],
  // Cereales y tubérculos
  ["tortilla-maiz", "Tortilla de maíz", "Cereales", "listo", "218,5.7,44.6,2.9,6.3,0.9,45,81,1.2,186,72,0,0,0", [["1 pieza (30 g)", 30], ["1 taquera (20 g)", 20]], "tortillas"],
  ["tortilla-harina", "Tortilla de harina", "Cereales", "listo", "306,8.2,50,8,3.5,2.5,600,120,3,150,20,0,0,0", [["1 pieza (40 g)", 40]]],
  ["arroz-crudo", "Arroz blanco", "Cereales", "crudo", "360,6.6,79,0.6,1.3,0.1,5,9,0.8,86,25,0,0,0", [["½ taza (95 g)", 95]], "arroz"],
  ["arroz-cocido", "Arroz blanco (sin sal)", "Cereales", "cocido", "130,2.7,28.2,0.3,0.4,0.1,1,10,0.2,35,12,0,0,0", [["1 taza (160 g)", 160]], "arroz blanco sin sal"],
  ["arroz-cocido-sal", "Arroz blanco (con sal)", "Cereales", "cocido", "130,2.7,28.2,0.3,0.4,0.1,382,10,0.2,35,12,0,0,0", [["1 taza (160 g)", 160]], "arroz blanco salado"],
  ["avena", "Avena en hojuelas", "Cereales", "crudo", "379,13.2,67.7,6.5,10.1,1,6,52,4.3,362,138,0,0,0", [["½ taza (40 g)", 40]]],
  ["bolillo", "Bolillo", "Cereales", "listo", "270,9,52,2.5,2.5,3,550,60,3,110,25,0,0,0", [["1 pieza (80 g)", 80]], "telera pan blanco"],
  ["pan-integral", "Pan integral de caja", "Cereales", "listo", "250,12,43,3.5,6,5,450,120,2.5,230,70,0,0,0", [["2 rebanadas (60 g)", 60]]],
  ["pan-dulce", "Pan dulce (concha)", "Cereales", "listo", "400,7,58,15,1.5,22,300,60,2,110,20,0,0,0", [["1 pieza (80 g)", 80]], "concha cuerno dona"],
  ["pasta-cocida", "Pasta (sin sal)", "Cereales", "cocido", "158,5.8,30.9,0.9,1.8,0.6,1,7,0.5,44,18,0,0,0", [["1 taza (140 g)", 140]], "espagueti sopa de pasta sin sal"],
  ["pasta-cocida-sal", "Pasta (con sal)", "Cereales", "cocido", "157,5.8,30.6,0.9,1.8,0.6,131,7,0.5,44,18,0,0,0", [["1 taza (140 g)", 140]], "espagueti sopa de pasta salada"],
  ["papa", "Papa hervida (con sal)", "Cereales", "cocido", "86,1.7,20,0.1,2,0.9,241,5,0.3,328,22,13,0,0", [["1 mediana (150 g)", 150]], "papas papa cocida salada"],
  ["papa-sin-sal", "Papa hervida (sin sal)", "Cereales", "cocido", "86,1.7,20,0.1,1.8,0.9,5,5,0.3,328,22,13,0,0", [["1 mediana (150 g)", 150]], "papas papa cocida sin sal"],
  ["totopos", "Totopos", "Cereales", "listo", "490,7,63,24,5,1,400,150,1.5,200,80,0,0,0", [["1 puño (30 g)", 30]], "tostadas chips de maiz"],
  ["elote", "Elote", "Cereales", "cocido", "96,3.4,21,1.5,2.4,4.5,240,3,0.5,218,26,5.5,0,0", [["1 pieza (150 g)", 150]], "maiz"],
  ["pozolero", "Maíz pozolero", "Cereales", "cocido", "72,1.5,14.3,0.9,2.5,0,210,10,0.6,9,16,0,0,0", [["1 taza (165 g)", 165]]],
  ["harina-trigo", "Harina de trigo", "Cereales", "crudo", "364,10.3,76,1,2.7,0.3,2,15,1.2,107,22,0,0,0", [["¼ taza (30 g)", 30]]],
  ["pan-molido", "Pan molido", "Cereales", "listo", "395,13,72,5.3,4.5,6,730,180,4.8,200,40,0,0,0", [["2 cucharadas (15 g)", 15]]],
  // Frutas y verduras
  ["platano", "Plátano", "Frutas", "listo", "89,1.1,22.8,0.3,2.6,12.2,1,5,0.3,358,27,8.7,0,0", [["1 pieza (120 g)", 120]]],
  ["manzana", "Manzana", "Frutas", "listo", "52,0.3,13.8,0.2,2.4,10.4,1,6,0.1,107,5,4.6,0,0", [["1 pieza (180 g)", 180]]],
  ["papaya", "Papaya", "Frutas", "listo", "43,0.5,11,0.3,1.7,7.8,8,20,0.3,182,21,61,0,0", [["1 taza (145 g)", 145]]],
  ["naranja", "Naranja", "Frutas", "listo", "47,0.9,11.8,0.1,2.4,9.4,0,40,0.1,181,10,53,0,0", [["1 pieza (130 g)", 130]]],
  ["pina", "Piña", "Frutas", "listo", "50,0.5,13,0.1,1.4,10,1,13,0.3,109,12,48,0,0", [["1 taza (165 g)", 165]]],
  ["aguacate", "Aguacate", "Verduras", "listo", "160,2,8.5,14.7,6.7,0.7,7,12,0.6,485,29,10,0,0", [["¼ pieza (50 g)", 50]]],
  ["jitomate", "Jitomate", "Verduras", "crudo", "18,0.9,3.9,0.2,1.2,2.6,5,10,0.3,237,11,14,0,0", [["1 pieza (120 g)", 120]], "tomate"],
  ["cebolla", "Cebolla", "Verduras", "crudo", "40,1.1,9.3,0.1,1.7,4.2,4,23,0.2,146,10,7.4,0,0", [["¼ pieza (30 g)", 30]]],
  ["lechuga", "Lechuga", "Verduras", "crudo", "15,1.4,2.9,0.2,1.3,0.8,28,36,0.9,194,13,9,0,0", [["1 taza (50 g)", 50]], "ensalada"],
  ["nopal", "Nopales", "Verduras", "cocido", "15,1.3,3.3,0.1,2,1.1,20,164,0.6,195,52,5,0,0", [["1 taza (150 g)", 150]], "nopal"],
  ["brocoli", "Brócoli", "Verduras", "cocido", "35,2.4,7.2,0.4,3.3,1.4,41,40,0.7,293,21,65,0,0", [["1 taza (155 g)", 155]], "verduras al vapor"],
  ["zanahoria", "Zanahoria", "Verduras", "crudo", "41,0.9,9.6,0.2,2.8,4.7,69,33,0.3,320,12,5.9,0,0", [["1 pieza (70 g)", 70]]],
  ["calabacita", "Calabacita", "Verduras", "cocido", "15,1.1,2.7,0.4,1,1.7,3,13,0.4,264,19,13,0,0", [["1 taza (180 g)", 180]], "calabaza"],
  ["espinaca", "Espinaca", "Verduras", "cocido", "23,3,3.8,0.3,2.4,0.4,70,136,3.6,466,87,10,0,0", [["1 taza (180 g)", 180]]],
  ["poblano", "Chile poblano", "Verduras", "cocido", "20,0.9,4.6,0.2,1.7,2.4,3,10,0.4,180,10,80,0,0", [["1 pieza (120 g)", 120]]],
  // Grasas, salsas y otros
  ["aceite", "Aceite vegetal", "Grasas", "listo", "884,0,0,100,0,0,0,0,0,0,0,0,0,0", [["1 cucharada (14 g)", 14]]],
  ["mayonesa", "Mayonesa", "Grasas", "listo", "680,1,0.6,75,0,0.6,635,8,0.2,20,1,0,0,0", [["1 cucharada (15 g)", 15]]],
  ["mole", "Mole preparado", "Salsas", "listo", "150,3,12,10,3,6,450,40,1.5,250,40,1,0,0", [["½ taza (120 g)", 120]], "mole poblano"],
  ["salsa-verde", "Salsa verde", "Salsas", "listo", "30,0.8,6,0.5,1.5,3.5,400,10,0.4,250,12,12,0,0", [["¼ taza (60 g)", 60]]],
  ["salsa-roja", "Salsa roja", "Salsas", "listo", "30,1,6,0.4,1.5,3.5,450,12,0.5,260,12,10,0,0", [["¼ taza (60 g)", 60]], "salsa guajillo"],
  ["catsup", "Cátsup", "Salsas", "listo", "101,1,27,0.1,0.3,22,900,15,0.4,280,13,4,0,0", [["1 cucharada (17 g)", 17]], "ketchup"],
  ["azucar", "Azúcar", "Dulces", "listo", "387,0,100,0,0,100,1,1,0,2,0,0,0,0", [["1 cucharadita (4 g)", 4]]],
  ["miel", "Miel", "Dulces", "listo", "304,0.3,82,0,0.2,82,4,6,0.4,52,2,0.5,0,0", [["1 cucharada (21 g)", 21]], "miel de abeja jarabe"],
  ["cacahuate", "Cacahuates", "Botanas", "listo", "567,25.8,16.1,49.2,8.5,4,18,92,4.6,705,168,0,0,0", [["1 puño (30 g)", 30]], "mani"],
  ["almendra", "Almendras", "Botanas", "listo", "579,21.2,21.6,49.9,12.5,4.4,1,269,3.7,733,270,0,0,0", [["1 puño (30 g)", 30]]],
  ["papitas", "Papas fritas de bolsa", "Botanas", "listo", "536,7,53,34.6,4.4,0.3,525,24,1.6,1275,67,19,0,0", [["1 bolsa (45 g)", 45]], "sabritas chips"],
  ["galletas-marias", "Galletas Marías", "Botanas", "listo", "440,7,75,12,2,20,350,40,3,110,20,0,0,0", [["6 piezas (35 g)", 35]], "galletas"],
  ["barra-proteina", "Barra de proteína", "Botanas", "listo", "360,33,38,12,10,5,300,200,3,250,60,0,0,0", [["1 barra (60 g)", 60]]],
  ["whey", "Proteína whey en polvo", "Suplementos", "listo", "380,78,8,5,0,4,200,400,1,500,60,0,0,0", [["1 scoop (30 g)", 30]], "proteina scoop"],
  // Bebidas (por 100 ml)
  ["refresco", "Refresco de cola", "Bebidas", "listo", "42,0,10.6,0,0,10.6,4,2,0,2,0,0,0,0", [["1 botella (600 ml)", 600], ["1 lata (355 ml)", 355]], "coca soda", "ml"],
  ["jugo-naranja", "Jugo de naranja", "Bebidas", "listo", "45,0.7,10.4,0.2,0.2,8.4,1,11,0.2,200,11,50,0,0", [["1 vaso (250 ml)", 250]], "jugo", "ml"],
  ["cerveza", "Cerveza clara", "Bebidas", "listo", "43,0.5,3.6,0,0,0,4,4,0,27,6,0,0,0", [["1 lata (355 ml)", 355]], "chela", "ml"],
  ["cafe", "Café negro", "Bebidas", "listo", "1,0.1,0,0,0,0,2,2,0,49,3,0,0,0", [["1 taza (240 ml)", 240]], "cafe americano", "ml"],
  ["agua-jamaica", "Agua de jamaica", "Bebidas", "listo", "40,0,10,0,0,10,5,5,0.2,20,2,0,0,0", [["1 vaso (300 ml)", 300]], "agua fresca horchata", "ml"],
  ["atole", "Atole", "Bebidas", "listo", "85,2.5,15,1.5,0.5,9,40,90,0.4,120,10,0,0.8,0.3", [["1 vaso (250 ml)", 250]], "champurrado", "ml"],
];

export const BASE_FOODS: Food[] = ROWS.map(([id, name, category, state, values, servings, aliases, unit]) => ({
  id, name, category, state, unit: unit ?? "g", per100: n(values),
  servings: servings.map(([label, g]) => ({ label, g })), aliases, quality: "estimado", source: "base",
}));
