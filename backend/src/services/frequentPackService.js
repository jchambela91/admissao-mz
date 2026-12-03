import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createZip } from "./zipService.js";

// =====================================================
// PACOTE DE EXAMES SIMULADOS
//
// A pasta storage/frequent reúne todos os exames e
// resoluções carregados para o sistema. Tudo é entregue
// num único ZIP, vendido a 35 MT no painel de exames
// resolvidos e só depois da validação do administrador.
// =====================================================

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Fora de src/uploads de propósito: os PDFs pagos nunca são
// servidos pelo express.static de /uploads.
const ROOT = path.resolve(__dirname, "../../storage/frequent");

const PACK = {
    key: "exames-frequentes",
    label: "Exames simulados",
    description:
        "Todos os exames e resoluções carregados no sistema, reunidos num único ZIP.",
    price: 35
};

const walk = (directory) => {
    const entries = [];

    let items;

    try {
        items = fs.readdirSync(directory, { withFileTypes: true });
    } catch {
        return entries;
    }

    for (const item of items.sort((a, b) => a.name.localeCompare(b.name, "pt"))) {
        const fullPath = path.join(directory, item.name);

        if (item.isDirectory()) {
            entries.push(...walk(fullPath));
            continue;
        }

        const stat = fs.statSync(fullPath);

        if (!stat.isFile() || stat.size === 0) continue;

        entries.push({
            absolutePath: fullPath,
            name: path.relative(ROOT, fullPath).replace(/\\/g, "/"),
            size: stat.size
        });
    }

    return entries;
};

class FrequentPackService {

    files() {
        return walk(ROOT);
    }

    list() {
        const files = this.files();

        if (!files.length) return [];

        return [{
            key: PACK.key,
            label: PACK.label,
            description: PACK.description,
            price: PACK.price,
            files_count: files.length,
            files: files.map((file) => ({ name: file.name, size: file.size })),
            download_url: `/frequent-packs/${PACK.key}/download`
        }];
    }

    buildZip(key) {
        if (key !== PACK.key) return null;

        const entries = [];

        for (const file of this.files()) {
            try {
                entries.push({
                    name: file.name,
                    data: fs.readFileSync(file.absolutePath)
                });
            } catch {
                // Um ficheiro ilegível não impede o resto do pacote.
            }
        }

        if (!entries.length) return null;

        return {
            buffer: createZip(entries),
            fileName: "exames-simulados-admissao-mz.zip",
            count: entries.length
        };
    }
}

export default new FrequentPackService();
