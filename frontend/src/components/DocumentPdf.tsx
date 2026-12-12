import {
  Document,
  Font,
  Link,
  Page,
  StyleSheet,
  Text,
  View,
} from "@react-pdf/renderer";
import type { Clause, FieldValue, FilledDocument, Inline } from "@/lib/documents/types";
import { DISCLAIMER } from "./Disclaimer";

/** Printed in place of a value the user left blank, so it can be completed by hand. */
const BLANK_LINE = "____________________";

/**
 * Noto Serif, served from public/fonts. The PDF's built-in fonts (Times and the like) only
 * cover Western European letters, so names such as "Michał" or "Łódź" came out garbled.
 * Noto Serif covers Latin (including Central European), Greek and Cyrillic.
 */
const FONT_FAMILY = "Noto Serif";
Font.register({
  family: FONT_FAMILY,
  fonts: [
    { src: "/fonts/NotoSerif-Regular.ttf" },
    { src: "/fonts/NotoSerif-Bold.ttf", fontWeight: "bold" },
  ],
});

/**
 * How much room (in points) a heading needs below it on the same page; with less,
 * it moves to the next page with its text instead of being left alone at the bottom.
 */
const KEEP_WITH_NEXT = 40;

const styles = StyleSheet.create({
  page: {
    paddingVertical: 56,
    paddingHorizontal: 64,
    fontFamily: FONT_FAMILY,
    fontSize: 11,
    color: "#1c1917",
  },
  title: {
    fontWeight: "bold",
    fontSize: 17,
    textAlign: "center",
    marginBottom: 14,
  },
  heading: { fontWeight: "bold", fontSize: 12, marginTop: 10 },
  paragraph: { marginTop: 3 },
  term: { fontWeight: "bold", color: "#3730a3" },
  link: { color: "#1c1917" },
  table: {
    marginTop: 10,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderColor: "#a8a29e",
  },
  row: { flexDirection: "row" },
  // Borders are drawn on Views: react-pdf does not draw them on Text.
  cell: {
    flex: 1,
    minHeight: 26,
    padding: 5,
    borderRightWidth: 1,
    borderBottomWidth: 1,
    borderColor: "#a8a29e",
  },
  labelCell: { flex: 0.7 },
  signatureRow: { minHeight: 44 },
  bold: { fontWeight: "bold" },
  centered: { fontWeight: "bold", textAlign: "center" },
  footer: { marginTop: 10, fontSize: 8.5, color: "#57534e" },
  disclaimer: { marginTop: 10, padding: 6, fontSize: 8.5, backgroundColor: "#fdf3d6" },
  subtitle: { fontSize: 9, textAlign: "center", color: "#78716c", marginBottom: 12 },
  clause: { marginTop: 6, textAlign: "justify" },
  subClauses: { paddingLeft: 16 },
  pageNumber: {
    position: "absolute",
    bottom: 28,
    left: 0,
    right: 0,
    textAlign: "center",
    fontSize: 8.5,
    color: "#78716c",
  },
});

/** The filled-in agreement as a PDF: the cover page, then the standard terms on a new page. */
export function DocumentPdf({ doc }: { doc: FilledDocument }) {
  return (
    <Document title={doc.title} author="Prelegal" subject={`Common Paper ${doc.title}`}>
      <Page size="LETTER" style={styles.page}>
        <Text style={styles.title}>{doc.title}</Text>
        <Text style={styles.subtitle}>COVER PAGE</Text>
        <Text>{doc.intro}</Text>

        <Text style={styles.heading} minPresenceAhead={KEEP_WITH_NEXT}>
          Key Terms
        </Text>
        {doc.keyTerms.map((term) => (
          <Text key={term.name} style={styles.paragraph}>
            <Text style={styles.bold}>{term.name}: </Text>
            {valueText(term.value)}
          </Text>
        ))}

        {/* Long rows, such as a multi-line Notice Address, may break across pages. */}
        <View>
          <Text style={{ marginTop: 14 }} minPresenceAhead={KEEP_WITH_NEXT}>
            By signing this Cover Page, each party agrees to enter into this {doc.title}.
          </Text>
          <View style={styles.table}>
            <View style={styles.row} wrap={false} minPresenceAhead={KEEP_WITH_NEXT}>
              <View style={[styles.cell, styles.labelCell]} />
              {doc.parties.map((party) => (
                <View key={party} style={styles.cell}>
                  <Text style={styles.centered}>{party.toUpperCase()}</Text>
                </View>
              ))}
            </View>
            {doc.signatureRows.map((row) => (
              <View
                key={row.label}
                style={
                  row.label === "Signature"
                    ? [styles.row, styles.signatureRow]
                    : styles.row
                }
              >
                <View style={[styles.cell, styles.labelCell]}>
                  <Text style={styles.bold}>{row.label}</Text>
                </View>
                {row.values.map((value, i) => (
                  <View key={i} style={styles.cell}>
                    <Text>{valueText(value)}</Text>
                  </View>
                ))}
              </View>
            ))}
          </View>
        </View>
        <Text style={styles.footer}>{doc.coverFooter}</Text>
        <Text style={styles.disclaimer}>{DISCLAIMER}</Text>
        <PageNumber />
      </Page>

      <Page size="LETTER" style={styles.page}>
        <Text style={styles.title}>{doc.termsTitle}</Text>
        <Clauses clauses={doc.clauses} />
        {doc.termsFooter && (
          <Text style={styles.footer}>
            <InlineRuns runs={doc.termsFooter} />
          </Text>
        )}
        <PageNumber />
      </Page>
    </Document>
  );
}

function Clauses({ clauses }: { clauses: Clause[] }) {
  return clauses.map((clause) => (
    <View key={clause.label}>
      <Text style={styles.clause}>
        <Text style={styles.bold}>{clause.label}</Text> <InlineRuns runs={clause.body} />
      </Text>
      {clause.children.length > 0 && (
        <View style={styles.subClauses}>
          <Clauses clauses={clause.children} />
        </View>
      )}
    </View>
  ));
}

function valueText(value: FieldValue): string {
  return value === null ? BLANK_LINE : value;
}

function PageNumber() {
  return (
    <Text
      style={styles.pageNumber}
      fixed
      render={({ pageNumber, totalPages }) =>
        `Page ${pageNumber} of ${totalPages}`
      }
    />
  );
}

function InlineRuns({ runs }: { runs: Inline[] }) {
  return runs.map((run, i) => {
    switch (run.kind) {
      case "strong":
        return (
          <Text key={i} style={styles.bold}>
            {run.text}
          </Text>
        );
      case "term":
        return (
          <Text key={i} style={styles.term}>
            {run.text}
          </Text>
        );
      case "link":
        return (
          <Link key={i} src={run.href} style={styles.link}>
            {run.text}
          </Link>
        );
      default:
        return <Text key={i}>{run.text}</Text>;
    }
  });
}
