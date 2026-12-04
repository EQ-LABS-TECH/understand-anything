import fs from "node:fs";

const graphPath = process.argv[2];
const backupPath = `${graphPath}.before-layer.bak`;

if (!fs.existsSync(graphPath)) throw new Error("No existe el grafo");
if (fs.existsSync(backupPath)) throw new Error("Ya existe la copia de seguridad");

const graph = JSON.parse(fs.readFileSync(graphPath, "utf8"));
const fileIds = graph.nodes.filter(n => n.type === "file").map(n => n.id);

if (fileIds.length === 0) throw new Error("No se encontraron nodos file");
if ((graph.layers ?? []).length !== 0) throw new Error("El grafo ya tiene capas");

fs.copyFileSync(graphPath, backupPath);

graph.layers = [{
  id: "layer:tp-monorepo",
  name: "TP-MONOREPO",
  description: "Estructura general del monorepositorio",
  nodeIds: fileIds
}];

fs.writeFileSync(graphPath, JSON.stringify(graph, null, 2) + "\n", "utf8");

console.log({
  backup: backupPath,
  filesAssigned: fileIds.length,
  layers: graph.layers.length
});
