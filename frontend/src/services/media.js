import api from "./api.js";

/*
|--------------------------------------------------------------------------
| Origem do backend
|--------------------------------------------------------------------------
| VITE_API_BASE_URL aponta para o servidor sem /api
| (ex.: http://localhost:3000). Se não estiver definido,
| derivamos do baseURL do axios removendo o /api final.
|--------------------------------------------------------------------------
*/

const apiOrigin = () => {

    const configured =
        (import.meta.env.VITE_API_BASE_URL || "").trim();

    const base =
        configured || (api.defaults.baseURL || "");

    return base
        .replace(/\/+$/, "")
        .replace(/\/api$/, "");
};

/*
|--------------------------------------------------------------------------
| Caminhos guardados na base de dados
|--------------------------------------------------------------------------
| Os logotipos foram registados como "/src/uploads/uem.png",
| que é o caminho no disco do backend e não uma URL pública.
| O express serve essa pasta em "/uploads", por isso
| normalizamos todas as variantes aceites:
|
|   /src/uploads/uem.png        -> /uploads/uem.png
|   src/uploads/uem.png         -> /uploads/uem.png
|   backend/src/uploads/uem.png -> /uploads/uem.png
|   uploads/uem.png             -> /uploads/uem.png
|   uem.png                     -> /uploads/uem.png
|   /uploads/uem.png            -> /uploads/uem.png
|   https://.../uem.png         -> inalterado
|--------------------------------------------------------------------------
*/

export function resolveUploadUrl(value) {

    const raw =
        typeof value === "string"
            ? value.trim()
            : "";

    if (!raw) {
        return null;
    }

    // URL absoluta, data URI ou blob: já está pronta.
    if (
        /^(https?:)?\/\//i.test(raw) ||
        /^(data|blob):/i.test(raw)
    ) {
        return raw;
    }

    let path = raw.replace(/\\/g, "/");

    path = path.replace(
        /^\.?\/*(?:backend\/)?src\/uploads\//i,
        "/uploads/"
    );

    if (/^uploads\//i.test(path)) {
        path = `/${path}`;
    } else if (!path.includes("/")) {
        // Só o nome do ficheiro.
        path = `/uploads/${path}`;
    } else if (!path.startsWith("/")) {
        path = `/${path}`;
    }

    return `${apiOrigin()}${path}`;
}

export default resolveUploadUrl;
