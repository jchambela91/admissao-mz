// =====================================================
// ZIP SEM DEPENDÊNCIAS
//
// Os PDFs dos exames resolvidos não comprimem bem, por
// isso o pacote usa o método "store" (sem compressão).
// Isto evita acrescentar uma dependência só para juntar
// alguns ficheiros num único download.
// =====================================================

const CRC_TABLE = (() => {
    const table = new Uint32Array(256);

    for (let i = 0; i < 256; i += 1) {
        let value = i;

        for (let bit = 0; bit < 8; bit += 1) {
            value = value & 1
                ? 0xedb88320 ^ (value >>> 1)
                : value >>> 1;
        }

        table[i] = value >>> 0;
    }

    return table;
})();

const crc32 = (buffer) => {
    let crc = 0xffffffff;

    for (let i = 0; i < buffer.length; i += 1) {
        crc = CRC_TABLE[(crc ^ buffer[i]) & 0xff] ^ (crc >>> 8);
    }

    return (crc ^ 0xffffffff) >>> 0;
};

const dosDateTime = (date) => ({
    time:
        ((date.getHours() << 11) |
            (date.getMinutes() << 5) |
            Math.floor(date.getSeconds() / 2)) &
        0xffff,
    date:
        (((date.getFullYear() - 1980) << 9) |
            ((date.getMonth() + 1) << 5) |
            date.getDate()) &
        0xffff
});

/**
 * Cria um ZIP em memória.
 *
 * @param {Array<{ name: string, data: Buffer|string }>} entries
 * @param {Date} [date]
 * @returns {Buffer}
 */
export const createZip = (entries, date = new Date()) => {
    const chunks = [];
    const central = [];
    const { time, date: dosDate } = dosDateTime(date);

    let offset = 0;

    for (const entry of entries) {
        const name = Buffer.from(entry.name, "utf8");
        const data = Buffer.isBuffer(entry.data)
            ? entry.data
            : Buffer.from(entry.data);

        const crc = crc32(data);

        const local = Buffer.alloc(30);
        local.writeUInt32LE(0x04034b50, 0);
        local.writeUInt16LE(20, 4);       // versão necessária
        local.writeUInt16LE(0x0800, 6);   // nomes em UTF-8
        local.writeUInt16LE(0, 8);        // método: store
        local.writeUInt16LE(time, 10);
        local.writeUInt16LE(dosDate, 12);
        local.writeUInt32LE(crc, 14);
        local.writeUInt32LE(data.length, 18);
        local.writeUInt32LE(data.length, 22);
        local.writeUInt16LE(name.length, 26);
        local.writeUInt16LE(0, 28);

        chunks.push(local, name, data);

        const header = Buffer.alloc(46);
        header.writeUInt32LE(0x02014b50, 0);
        header.writeUInt16LE(20, 4);
        header.writeUInt16LE(20, 6);
        header.writeUInt16LE(0x0800, 8);
        header.writeUInt16LE(0, 10);
        header.writeUInt16LE(time, 12);
        header.writeUInt16LE(dosDate, 14);
        header.writeUInt32LE(crc, 16);
        header.writeUInt32LE(data.length, 20);
        header.writeUInt32LE(data.length, 24);
        header.writeUInt16LE(name.length, 28);
        header.writeUInt16LE(0, 30);
        header.writeUInt16LE(0, 32);
        header.writeUInt16LE(0, 34);
        header.writeUInt16LE(0, 36);
        header.writeUInt32LE(0, 38);
        header.writeUInt32LE(offset, 42);

        central.push(header, name);

        offset += local.length + name.length + data.length;
    }

    const directory = Buffer.concat(central);

    const end = Buffer.alloc(22);
    end.writeUInt32LE(0x06054b50, 0);
    end.writeUInt16LE(0, 4);
    end.writeUInt16LE(0, 6);
    end.writeUInt16LE(entries.length, 8);
    end.writeUInt16LE(entries.length, 10);
    end.writeUInt32LE(directory.length, 12);
    end.writeUInt32LE(offset, 16);
    end.writeUInt16LE(0, 20);

    return Buffer.concat([...chunks, directory, end]);
};

export default { createZip };
