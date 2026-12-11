import {
  Document,
  Link,
  Page,
  StyleSheet,
  Text,
  View,
} from "@react-pdf/renderer";
import type { FieldValue, Inline, NdaDocument } from "@/lib/nda/types";

/** Printed in place of a value the user left blank, so it can be completed by hand. */
const BLANK_LINE = "____________________";

const styles = StyleSheet.create({
  page: {
    paddingVertical: 56,
    paddingHorizontal: 64,
    fontFamily: "Times-Roman",
    fontSize: 11,
    color: "#1c1917",
  },
  title: {
    fontFamily: "Times-Bold",
    fontSize: 17,
    textAlign: "center",
    marginBottom: 14,
  },
  heading: { fontFamily: "Times-Bold", fontSize: 12, marginTop: 10 },
  paragraph: { marginTop: 3 },
  term: { fontFamily: "Times-Bold", color: "#3730a3" },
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
  bold: { fontFamily: "Times-Bold" },
  centered: { fontFamily: "Times-Bold", textAlign: "center" },
  footer: { marginTop: 10, fontSize: 8.5, color: "#57534e" },
  clause: { marginTop: 7, textAlign: "justify" },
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

/** The filled-in Mutual NDA as a PDF: the cover page, then the Standard Terms on a new page. */
export function NdaPdf({ doc }: { doc: NdaDocument }) {
  return (
    <Document
      title={doc.title}
      author="Prelegal"
      subject="Common Paper Mutual NDA"
    >
      <Page size="LETTER" style={styles.page}>
        <Text style={styles.title}>{doc.title}</Text>
        <InlineText runs={doc.intro} />

        {doc.coverSections.map((section) => (
          <View key={section.heading} wrap={false}>
            <Text style={styles.heading}>{section.heading}</Text>
            {section.lines.map((line, i) => (
              <Text key={i} style={styles.paragraph}>
                {line.label && <Text style={styles.bold}>{line.label}: </Text>}
                {valueText(line.value)}
              </Text>
            ))}
          </View>
        ))}

        <View wrap={false}>
          <Text style={{ marginTop: 14 }}>{doc.signingStatement}</Text>
          <View style={styles.table}>
            <View style={styles.row}>
              <View style={[styles.cell, styles.labelCell]} />
              <View style={styles.cell}>
                <Text style={styles.centered}>PARTY 1</Text>
              </View>
              <View style={styles.cell}>
                <Text style={styles.centered}>PARTY 2</Text>
              </View>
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
        <InlineText runs={doc.coverFooter} style={styles.footer} />
        <PageNumber />
      </Page>

      <Page size="LETTER" style={styles.page}>
        <Text style={styles.title}>{doc.termsTitle}</Text>
        {doc.clauses.map((clause) => (
          <Text key={clause.number} style={styles.clause}>
            {clause.number}. <Text style={styles.bold}>{clause.title}</Text>.{" "}
            <InlineRuns runs={clause.body} />
          </Text>
        ))}
        <InlineText runs={doc.termsFooter} style={styles.footer} />
        <PageNumber />
      </Page>
    </Document>
  );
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

function InlineText({
  runs,
  style,
}: {
  runs: Inline[];
  style?: (typeof styles)[keyof typeof styles];
}) {
  return (
    <Text style={style}>
      <InlineRuns runs={runs} />
    </Text>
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
