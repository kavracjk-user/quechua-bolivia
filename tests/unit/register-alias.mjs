// Solo para ejecutar pruebas con `node --import` sin tsx: resuelve "@/..." y rutas sin extensión.
import { register } from "node:module";
register("./alias-hooks.mjs", import.meta.url);
