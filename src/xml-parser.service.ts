import { Injectable } from '@nestjs/common';
import { XMLParser } from 'fast-xml-parser';

@Injectable()
export class XmlService {
  extractTextViews(xmlContent: string): string[] {
    const parser = new XMLParser({
      ignoreAttributes: false,
      attributeNamePrefix: '',
    });
    const jsonObj = parser.parse(xmlContent);

    const matches: string[] = [];
    this.findTextViewNodes(jsonObj.hierarchy.node, matches);
    return matches;
  }

  private findTextViewNodes(node: any, matches: string[]) {
    if (node.class === 'android.widget.TextView') {
      matches.push(node.text);
    }
    if (node.node) {
      const children = Array.isArray(node.node) ? node.node : [node.node];
      for (const child of children) {
        this.findTextViewNodes(child, matches);
      }
    }
  }
}
