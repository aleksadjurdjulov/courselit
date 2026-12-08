import { toHeaderSafeText } from "../../../../packages/components-library/src/hooks/header-safe-text";

const isByteString = (value: string) =>
    Array.from(value).every((char) => char.charCodeAt(0) <= 255);

describe("toHeaderSafeText", () => {
    it("transliterates Serbian Latin letters", () => {
        expect(toHeaderSafeText("prikaz-slučaja ćšžđ ČĆŠŽĐ.jpg")).toBe(
            "prikaz-slucaja cszdj CCSZDj.jpg",
        );
    });

    it("transliterates Serbian Cyrillic", () => {
        expect(toHeaderSafeText("Приказ случаја Љубљана Џеп.png")).toBe(
            "Prikaz slucaja Ljubljana Dzep.png",
        );
    });

    it("strips other diacritics", () => {
        expect(toHeaderSafeText("Résumé Müller.pdf")).toBe("Resume Muller.pdf");
    });

    it("leaves plain ASCII unchanged", () => {
        expect(toHeaderSafeText("IMG_2024-01-01 (1).jpeg")).toBe(
            "IMG_2024-01-01 (1).jpeg",
        );
    });

    it("replaces anything else so the value is a valid header ByteString", () => {
        const result = toHeaderSafeText("scan 漢字 😀–v2.pdf");
        expect(result).toBe("scan __ __v2.pdf");
        expect(isByteString(result)).toBe(true);
        expect(() => new Headers({ media: result })).not.toThrow();
    });

    it("produces values that the original failing header rejects otherwise", () => {
        expect(() => new Headers({ media: "slučaj.jpg" })).toThrow();
        expect(
            () => new Headers({ media: toHeaderSafeText("slučaj.jpg") }),
        ).not.toThrow();
    });
});
