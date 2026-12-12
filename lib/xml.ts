/** A small XML reader for the parts of a Word file. It throws on anything malformed. */
export type XmlElement = { name: string; attributes: Record<string, string>; children: (XmlElement | string)[] };

const TAG = /<([^\s<>\/="']+)((?:\s+[^\s<>\/="']+\s*=\s*(?:"[^"<]*"|'[^'<]*'))*)\s*(\/?)>/y;
const ATTRIBUTE = /([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

export function parseXml(xml: string): XmlElement {
  const root: XmlElement = { name: "", attributes: {}, children: [] };
  const open = [root];
  let at = 0;
  while (at < xml.length) {
    const tag = xml.indexOf("<", at);
    const parent = open.at(-1)!;
    const text = xml.slice(at, tag < 0 ? undefined : tag);
    if (text && open.length > 1) parent.children.push(decodeEntities(text));
    if (tag < 0) break;

    if (xml.startsWith("<!--", tag)) at = after(xml, "-->", tag);
    else if (xml.startsWith("<?", tag)) at = after(xml, "?>", tag);
    else if (xml.startsWith("<![CDATA[", tag)) {
      at = after(xml, "]]>", tag);
      parent.children.push(xml.slice(tag + 9, at - 3));
    } else if (xml.startsWith("</", tag)) {
      at = after(xml, ">", tag);
      if (open.length === 1 || xml.slice(tag + 2, at - 1).trim() !== parent.name) throw new Error("A tag is closed out of order.");
      open.pop();
    } else {
      // A <!DOCTYPE> lands here and fails too. Word never writes one, and it can define its own text.
      TAG.lastIndex = tag;
      const match = TAG.exec(xml);
      if (!match) throw new Error("A tag is malformed.");
      const element: XmlElement = { name: match[1]!, attributes: {}, children: [] };
      for (const [, name, double, single] of match[2]!.matchAll(ATTRIBUTE)) {
        element.attributes[name!] = decodeEntities(double ?? single ?? "");
      }
      parent.children.push(element);
      if (!match[3]) open.push(element);
      at = TAG.lastIndex;
    }
  }
  const top = root.children.find((child) => typeof child !== "string");
  if (open.length > 1 || !top) throw new Error("The XML is cut short.");
  return top;
}

export function childOf(element: XmlElement | undefined, name: string): XmlElement | undefined {
  return element?.children.find((child): child is XmlElement => typeof child !== "string" && child.name === name);
}

export function elementsIn(element: XmlElement): XmlElement[] {
  return element.children.filter((child) => typeof child !== "string");
}

function after(xml: string, ending: string, from: number): number {
  const at = xml.indexOf(ending, from);
  if (at < 0) throw new Error("The XML is cut short.");
  return at + ending.length;
}

function decodeEntities(text: string): string {
  return text.replace(/&([^;&]*;?)/g, (_, entity: string) => {
    const name = entity.slice(0, -1);
    const code = /^#x[\da-f]+$/i.test(name) ? parseInt(name.slice(2), 16) : /^#\d+$/.test(name) ? Number(name.slice(1)) : null;
    const character = entity.endsWith(";") ? (code === null ? ENTITIES[name] : String.fromCodePoint(code)) : undefined;
    if (character === undefined) throw new Error("The XML uses a character it doesn't define.");
    return character;
  });
}
