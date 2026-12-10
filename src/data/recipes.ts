import { BASE_FOODS, type Food } from "./foods";
import { addNutrients, scaleNutrients, type Nutrients } from "./nutrients";

type RecipeDef = [id: string, name: string, category: string, serving: string, ingredients: [foodId: string, g: number][], aliases?: string, pieces?: number];

// Platillos mexicanos frecuentes, calculados a partir de sus ingredientes (porción típica, valores estimados).
const DEFS: RecipeDef[] = [
  ["pechuga-empanizada", "Pechuga empanizada", "Pollo", "1 pieza", [["pechuga-cruda", 150], ["huevo", 15], ["pan-molido", 25], ["aceite", 15]], "milanesa de pollo pollo empanizado"],
  ["tinga", "Tinga de pollo", "Pollo", "1 taza", [["pechuga-cocida", 120], ["jitomate", 60], ["cebolla", 30], ["aceite", 5]], "tinga"],
  ["caldo-pollo", "Caldo de pollo", "Pollo", "1 plato", [["pierna-piel", 120], ["arroz-cocido-sal", 50], ["zanahoria", 30], ["papa", 40], ["calabacita", 30]], "consome"],
  ["huevos-mexicana", "Huevos a la mexicana", "Huevo", "2 huevos", [["huevo", 100], ["jitomate", 40], ["cebolla", 20], ["aceite", 5]]],
  ["huevos-rancheros", "Huevos rancheros", "Huevo", "2 huevos", [["huevo", 100], ["tortilla-maiz", 60], ["salsa-roja", 80], ["aceite", 10]]],
  ["bistec-mexicana", "Bistec a la mexicana", "Carnes", "1 plato", [["res-cocida", 150], ["jitomate", 60], ["cebolla", 30], ["aceite", 8]]],
  ["picadillo", "Picadillo", "Carnes", "1 taza", [["molida-cocida", 100], ["papa", 40], ["zanahoria", 30], ["jitomate", 30], ["aceite", 5]]],
  ["enmoladas", "Enmoladas", "Platillos", "3 piezas", [["tortilla-maiz", 90], ["mole", 150], ["pechuga-cocida", 90], ["fresco", 20], ["crema", 20], ["cebolla", 10], ["aceite", 5]], "enchiladas de mole enchiladas con mole", 3],
  ["enchiladas-verdes", "Enchiladas verdes de pollo", "Platillos", "3 piezas", [["tortilla-maiz", 90], ["salsa-verde", 150], ["pechuga-cocida", 90], ["crema", 20], ["fresco", 20], ["cebolla", 10], ["aceite", 10]], "enchiladas rojas enchiladas", 3],
  ["enchiladas-suizas", "Enchiladas suizas", "Platillos", "3 piezas", [["tortilla-maiz", 90], ["salsa-verde", 120], ["crema", 40], ["pechuga-cocida", 90], ["manchego", 40], ["aceite", 10]], "suizas", 3],
  ["enfrijoladas", "Enfrijoladas", "Platillos", "3 piezas", [["tortilla-maiz", 90], ["frijol-cocido", 150], ["fresco", 30], ["crema", 20], ["cebolla", 10], ["aceite", 10]], "", 3],
  ["chilaquiles", "Chilaquiles verdes o rojos", "Platillos", "1 plato", [["totopos", 80], ["salsa-verde", 180], ["crema", 30], ["fresco", 30], ["cebolla", 15]], "chilaquiles"],
  ["chilaquiles-pollo", "Chilaquiles con pollo", "Platillos", "1 plato", [["totopos", 80], ["salsa-verde", 180], ["crema", 30], ["fresco", 30], ["cebolla", 15], ["pechuga-cocida", 90]]],
  ["chilaquiles-huevo", "Chilaquiles con huevo", "Platillos", "1 plato", [["totopos", 80], ["salsa-verde", 180], ["crema", 30], ["fresco", 30], ["huevo", 100], ["aceite", 5]]],
  ["pozole-pollo", "Pozole de pollo", "Platillos", "1 plato", [["pozolero", 200], ["pechuga-cocida", 90], ["lechuga", 20], ["cebolla", 10]], "pozole blanco verde"],
  ["pozole-puerco", "Pozole de puerco", "Platillos", "1 plato", [["pozolero", 200], ["cerdo-cocido", 100], ["lechuga", 20], ["cebolla", 10]], "pozole rojo"],
  ["chile-relleno", "Chile relleno de queso", "Platillos", "1 pieza", [["poblano", 100], ["oaxaca", 50], ["huevo", 30], ["harina-trigo", 8], ["aceite", 15], ["salsa-roja", 80]], "chiles rellenos", 1],
  ["sopes", "Sopes con carne", "Platillos", "2 piezas", [["tortilla-maiz", 80], ["refritos", 40], ["res-cocida", 40], ["crema", 15], ["fresco", 15], ["lechuga", 15], ["aceite", 8]], "sope", 2],
  ["flautas", "Flautas de pollo", "Platillos", "3 piezas", [["tortilla-maiz", 90], ["pechuga-cocida", 60], ["aceite", 15], ["crema", 20], ["fresco", 15], ["lechuga", 20]], "tacos dorados", 3],
  ["molletes", "Molletes", "Platillos", "2 mitades", [["bolillo", 90], ["refritos", 60], ["manchego", 40], ["jitomate", 20]], "mollete", 2],
  ["burrito", "Burrito de carne", "Platillos", "1 pieza", [["tortilla-harina", 70], ["molida-cocida", 80], ["refritos", 50], ["manchego", 25]], "burritos", 1],
  ["arroz-rojo", "Arroz rojo", "Platillos", "1 taza", [["arroz-cocido-sal", 150], ["jitomate", 15], ["cebolla", 5], ["aceite", 6]], "arroz a la mexicana"],
  ["hotcakes", "Hot cakes con miel", "Platillos", "3 piezas", [["harina-trigo", 60], ["leche-entera", 60], ["huevo", 25], ["azucar", 10], ["aceite", 5], ["miel", 30]], "pancakes", 3],
  ["atun-mexicana", "Atún a la mexicana", "Mar", "1 lata preparada", [["atun-agua", 100], ["jitomate", 40], ["cebolla", 15]]],
  ["coctel-camaron", "Cóctel de camarón", "Mar", "1 vaso", [["camaron", 120], ["catsup", 40], ["aguacate", 20], ["cebolla", 10], ["jitomate", 30]], "campechana"],
  ["taco-pastor", "Taco al pastor", "Calle", "1 taco", [["tortilla-maiz", 30], ["pastor", 45], ["pina", 10], ["cebolla", 5]], "tacos al pastor", 1],
  ["taco-bistec", "Taco de bistec", "Calle", "1 taco", [["tortilla-maiz", 30], ["res-cocida", 50], ["cebolla", 5], ["aceite", 2]], "tacos de asada", 1],
  ["taco-suadero", "Taco de suadero", "Calle", "1 taco", [["tortilla-maiz", 30], ["suadero", 45]], "", 1],
  ["taco-carnitas", "Taco de carnitas", "Calle", "1 taco", [["tortilla-maiz", 30], ["carnitas", 50]], "", 1],
  ["taco-barbacoa", "Taco de barbacoa", "Calle", "1 taco", [["tortilla-maiz", 30], ["barbacoa", 50]], "", 1],
  ["taco-guisado", "Taco de guisado", "Calle", "1 taco", [["tortilla-maiz", 50], ["arroz-rojo", 30], ["molida-cocida", 40], ["papa", 20]], "tacos de guisado", 1],
  ["taco-canasta", "Taco de canasta", "Calle", "1 taco", [["tortilla-maiz", 30], ["papa", 30], ["aceite", 6]], "tacos sudados", 1],
  ["quesadilla", "Quesadilla de queso", "Calle", "1 pieza", [["tortilla-maiz", 45], ["oaxaca", 40]], "quesadillas", 1],
  ["torta-milanesa", "Torta de milanesa", "Calle", "1 torta", [["bolillo", 90], ["pechuga-empanizada", 120], ["refritos", 30], ["jitomate", 20], ["aguacate", 30], ["mayonesa", 10]], "tortas", 1],
  ["torta-jamon", "Torta de jamón", "Calle", "1 torta", [["bolillo", 90], ["jamon-pavo", 50], ["panela", 30], ["jitomate", 20], ["mayonesa", 10]], "", 1],
  ["pambazo", "Pambazo", "Calle", "1 pieza", [["bolillo", 90], ["papa", 60], ["chorizo", 30], ["salsa-roja", 30], ["aceite", 10], ["crema", 10], ["lechuga", 10]], "pambazos", 1],
  ["elote-preparado", "Elote preparado", "Calle", "1 pieza", [["elote", 150], ["mayonesa", 15], ["fresco", 10]], "elote con mayonesa esquites", 1],
  ["licuado", "Licuado de plátano", "Bebidas", "1 vaso", [["leche-entera", 250], ["platano", 100], ["azucar", 10]], "licuado"],
];

function buildRecipes(): Food[] {
  const byId = new Map<string, Food>(BASE_FOODS.map((f) => [f.id, f]));
  const out: Food[] = [];
  for (const [id, name, category, serving, ingredients, aliases, pieces] of DEFS) {
    let total: Nutrients = {}; let grams = 0;
    for (const [fid, g] of ingredients) {
      const f = byId.get(fid); if (!f) continue;
      total = addNutrients(total, f.per100, g / 100); grams += g;
    }
    const food: Food = {
      id: "r-" + id, name, category, state: "platillo", unit: "g",
      per100: scaleNutrients(total, 100 / grams),
      servings: [{ label: serving, g: Math.round(grams) }, ...(pieces && pieces > 1 ? [{ label: "1 pieza", g: Math.round(grams / pieces) }] : [])],
      aliases: aliases || undefined, quality: "estimado", source: "receta",
      ingredients: ingredients.map(([foodId, g]) => ({ foodId, g })),
    };
    out.push(food); byId.set(id, food);
  }
  return out;
}

export const RECIPES: Food[] = buildRecipes();
export const CATALOG: Food[] = [...BASE_FOODS, ...RECIPES];
