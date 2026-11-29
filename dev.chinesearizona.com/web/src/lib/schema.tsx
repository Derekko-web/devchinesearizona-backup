type JsonLdData = Record<string, unknown> | Array<Record<string, unknown>>;

type JsonLdProps = {
  data: JsonLdData;
};

// JSON.stringify leaves "<", ">" and "&" as they are, so a text field holding
// "</script>" would end the script tag early and the rest would be read as
// HTML (issue #580). Owners will soon edit descriptions that land here.
// Writing these characters, and U+2028 / U+2029, as \uXXXX escapes keeps the
// output the same JSON: they can only occur inside strings, where the escape
// means the same character.
export function serializeJsonLd(data: JsonLdData): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function JsonLd({ data }: JsonLdProps) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: serializeJsonLd(data),
      }}
    />
  );
}
