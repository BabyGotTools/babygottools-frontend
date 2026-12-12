/** Kit Data tools (CSV, JSON, statistics): compact definitions, expanded in data/devTools.ts. */
import type { KitToolDef } from "./defineKitTool";

export const kitDataDefs: KitToolDef[] = [
  {
    slug: "csv-delimiter-converter",
    title: "CSV Delimiter Converter",
    desc: "Switch between comma, semicolon, tab and pipe separated data.",
    heroDesc:
      "Convert delimited data between commas, semicolons, tabs and pipes without breaking quoted values. Handy when Excel in Europe saves semicolons, a system expects commas, or a database export uses pipes. The input separator is detected for you.",
    icon: "swap_horiz",
    category: "data",
    subject: "Your data",
    tags: ["csv delimiter", "semicolon to comma", "comma to semicolon", "pipe delimited", "excel csv", "separator"],
    related: ["csv-to-tsv", "tsv-to-csv", "csv-formatter", "csv-validator"],
    faqs: [
      { q: "Why does Excel save my CSV with semicolons?", a: "In countries that use a comma as the decimal mark (1.250,50), Excel uses semicolons to separate values. Convert to commas here before importing into tools that expect them." },
      { q: "Will decimal commas be changed?", a: "No. Only the separator between values changes. 1250,50 stays 1250,50 and is quoted when the new separator is a comma." },
    ],
  },
  {
    slug: "csv-to-tsv",
    title: "CSV to TSV",
    desc: "Comma-separated to tab-separated values.",
    heroDesc:
      "Turn CSV into tab-separated values, which paste straight into spreadsheet cells and are easy to process with command-line tools. Quoted values with commas inside are handled, and line breaks inside values can be flattened so every row stays on one line.",
    icon: "keyboard_tab",
    category: "data",
    subject: "Your data",
    tags: ["csv to tsv", "tab separated", "tsv", "spreadsheet", "paste into excel", "convert"],
    related: ["tsv-to-csv", "csv-delimiter-converter", "csv-formatter", "csv-to-json-converter"],
    faqs: [
      { q: "Why flatten line breaks?", a: "Most TSV readers treat every line as a row and don't understand quotes, so a line break inside a value would split it. Turn the option off to keep them, quoted CSV-style." },
      { q: "Can I paste the result into Excel or Google Sheets?", a: "Yes. Copy the output and paste it into a cell: tab-separated text fills one value per cell." },
    ],
  },
  {
    slug: "tsv-to-csv",
    title: "TSV to CSV",
    desc: "Tab-separated to comma-separated, with correct quoting.",
    heroDesc:
      "Paste tab-separated data, including cells copied straight from Excel or Google Sheets, and get a proper CSV file. Values that contain commas, quotes or line breaks are quoted correctly, so the file opens the same way everywhere.",
    icon: "keyboard_tab",
    category: "data",
    subject: "Your data",
    tags: ["tsv to csv", "tab separated", "spreadsheet to csv", "paste from excel", "csv", "convert"],
    related: ["csv-to-tsv", "csv-delimiter-converter", "csv-formatter", "csv-to-sql"],
    faqs: [
      { q: "Can I paste cells from a spreadsheet?", a: "Yes. Spreadsheets copy cells as tab-separated text, so select a range, copy, and paste it here." },
      { q: "What does “Input has quoted cells” do?", a: "Plain TSV has no quotes, so a quote character is kept as part of the value. Turn this on if your TSV was written with CSV-style quotes around values." },
    ],
  },
  {
    slug: "csv-formatter",
    title: "CSV Formatter",
    desc: "Normalise quoting, trim values, fix ragged rows and line endings.",
    heroDesc:
      "Tidy a messy CSV file: trim stray spaces, remove blank rows, give every row the same number of columns, and write it back with consistent quoting and the line endings your system expects. Or view it as aligned columns that are easy to read.",
    icon: "format_align_left",
    category: "data",
    subject: "Your data",
    tags: ["csv formatter", "clean csv", "normalize csv", "crlf", "csv quotes", "csv beautifier"],
    related: ["csv-validator", "csv-cleaner", "csv-delimiter-converter", "csv-duplicates"],
    faqs: [
      { q: "Which line endings should I pick?", a: "LF for most tools, databases and Git; CRLF for files that will be opened in Excel on Windows or sent to systems that require it." },
      { q: "What happens to rows with too many values?", a: "They're kept as they are. Use the CSV Validator to see which rows don't match the header." },
    ],
  },
  {
    slug: "csv-validator",
    title: "CSV Validator",
    desc: "Find ragged rows, duplicate headers and parse errors.",
    heroDesc:
      "Check a CSV file before importing it: rows with too many or too few values, missing or repeated column names, unclosed quotes, empty rows, mixed line endings and a byte-order mark are all reported, with the row number of each problem.",
    icon: "fact_check",
    category: "data",
    subject: "Your data",
    tags: ["csv validator", "csv lint", "check csv", "csv errors", "ragged rows", "import csv"],
    related: ["csv-formatter", "csv-cleaner", "csv-missing", "csv-analyzer"],
    faqs: [
      { q: "Why does one bad quote break everything after it?", a: "A quote opens a value that can contain commas and line breaks, so an unclosed quote swallows the rest of the file into one cell. The report shows the row where it starts." },
      { q: "Are row numbers counted with the header?", a: "Yes. Row 1 is the header, so row 3 is the second data row, matching what a spreadsheet shows." },
    ],
  },
  {
    slug: "csv-duplicates",
    title: "Duplicate Row Finder",
    desc: "Count and remove duplicate rows in CSV, by whole row or chosen columns.",
    heroDesc:
      "Find rows that appear more than once in a CSV file and remove the extra copies, keeping the first. Compare whole rows or only certain columns, such as email, and ignore differences in upper and lower case and stray spaces, so ADA@example.com and ada@example.com count as the same.",
    icon: "content_copy",
    category: "data",
    subject: "Your data",
    tags: ["remove duplicates csv", "dedupe", "duplicate rows", "unique rows", "csv", "mailing list"],
    related: ["csv-cleaner", "remove-duplicate-lines", "csv-validator", "csv-sort-filter"],
    faqs: [
      { q: "Which copy is kept?", a: "The first one in the file. The others are removed, and the row numbers of every group are listed so you can check them." },
      { q: "Can I see the duplicates instead of removing them?", a: "Choose “Only the duplicated rows” to list every row that has a copy, including the first, so you can review them before deleting anything." },
    ],
  },
  {
    slug: "csv-merge-columns",
    title: "Column Merger",
    desc: "Join CSV columns into one with a separator.",
    heroDesc:
      "Combine columns such as first, middle and last name, or street, city and postcode, into one column with the separator you choose. Empty values are skipped, so a missing middle name never leaves a double space. The new column takes the place of the ones it replaces.",
    icon: "merge",
    category: "data",
    subject: "Your data",
    tags: ["merge columns", "combine columns", "concatenate", "full name", "csv", "join cells"],
    related: ["csv-split-column", "csv-cleaner", "csv-formatter", "csv-sort-filter"],
    faqs: [
      { q: "How do I choose the columns?", a: "Type their names or numbers separated by commas, in the order they should be joined: first_name, last_name or 2, 3." },
      { q: "Can I keep the original columns?", a: "Yes, turn on “Keep the original columns” and the merged column is added at the end instead." },
    ],
  },
  {
    slug: "csv-split-column",
    title: "Column Splitter",
    desc: "Split one CSV column into several by a delimiter.",
    heroDesc:
      "Break one column into several, such as a full name into first and last name, or “City/Country” into two columns. Limit the number of parts so everything after the first space stays together, name the new columns, and rows with fewer parts get empty cells instead of shifting.",
    icon: "call_split",
    category: "data",
    subject: "Your data",
    tags: ["split column", "text to columns", "split csv", "first last name", "delimiter", "excel text to columns"],
    related: ["csv-merge-columns", "csv-cleaner", "regex-splitter", "csv-formatter"],
    faqs: [
      { q: "What does “at most this many parts” do?", a: "With 2, “Grace Brewster Hopper” splits into “Grace” and “Brewster Hopper”: the last part keeps the rest. Use 0 to split at every separator." },
      { q: "Is this like Excel's Text to Columns?", a: "Yes, for one column at a time, and it works on files of any size without opening a spreadsheet." },
    ],
  },
  {
    slug: "csv-cleaner",
    title: "CSV Cleaner",
    desc: "Trim, dedupe, rename and tidy CSV columns in one go.",
    heroDesc:
      "Clean an export before using it: trim and collapse stray spaces, remove empty rows, empty columns and duplicate rows, turn numbers like $1,250.50 into 1250.50, give columns tidy snake_case names, and rename or remove columns. A summary shows exactly what changed.",
    icon: "cleaning_services",
    category: "data",
    subject: "Your data",
    tags: ["csv cleaner", "clean data", "tidy csv", "remove empty columns", "snake case headers", "data cleaning"],
    related: ["csv-formatter", "csv-duplicates", "csv-missing", "csv-validator"],
    faqs: [
      { q: "In which order are the steps applied?", a: "Removing columns first, then tidying values and numbers, then empty rows and columns, duplicates, renames and finally snake_case names. Renames use the original column names." },
      { q: "Does “1,250.50 into 1250.50” touch other values?", a: "Only values that are a number with comma thousands separators, optionally with a currency sign. Text, dates and European decimals like 1250,50 are left alone." },
    ],
  },
  {
    slug: "csv-missing",
    title: "Missing Value Analyzer",
    desc: "See how many empty cells each CSV column has at a glance.",
    heroDesc:
      "Paste a CSV file to see, for every column, how many values are missing, how many are filled and what percentage that is, with a small bar for each. Placeholders like NA, N/A, null, - and ? can count as missing too, and you'll see how many rows are complete.",
    icon: "grid_off",
    category: "data",
    subject: "Your data",
    tags: ["missing values", "empty cells", "null values", "data quality", "csv", "completeness"],
    related: ["csv-analyzer", "csv-cleaner", "csv-validator", "statistics-calculator"],
    faqs: [
      { q: "What counts as missing?", a: "Empty cells and cells with only spaces. With the option on, also common placeholders: NA, N/A, null, none, NaN, -, --, ?, missing and #N/A, in any case." },
      { q: "What should I do with columns that are mostly empty?", a: "If a column is almost always missing, it usually can't be relied on. Remove it with the CSV Cleaner, or fill it from another source before analysing." },
    ],
  },
  {
    slug: "statistics-calculator",
    title: "Statistics Calculator",
    desc: "Mean, median, mode, standard deviation, quartiles, outliers and more, with a box plot.",
    heroDesc:
      "Paste a list of numbers for a full summary: mean, median and mode, sample and population standard deviation, quartiles and IQR, outliers by the 1.5 × IQR rule, skewness, kurtosis, standard error and a 95% confidence interval, plus a box plot that shows the spread at a glance.",
    icon: "query_stats",
    category: "data",
    subject: "Your numbers",
    tags: ["statistics calculator", "descriptive statistics", "box plot", "quartiles", "outliers", "confidence interval", "skewness"],
    related: ["standard-deviation", "percentile-calculator", "average-calculator", "csv-analyzer"],
    faqs: [
      { q: "Sample or population standard deviation?", a: "Use the sample figure when your numbers are a sample of a bigger group (most of the time); it divides by n − 1. Use population only when you have every value there is." },
      { q: "How are outliers found?", a: "With Tukey's rule: values more than 1.5 × IQR below the first quartile or above the third. They're circled in red on the box plot." },
      { q: "How is the confidence interval worked out?", a: "Mean ± t × standard error, with t from Student's t-distribution for n − 1 degrees of freedom, which is right for small samples as well as large ones." },
    ],
  },
  {
    slug: "standard-deviation",
    title: "Standard Deviation Calculator",
    desc: "Sample and population standard deviation and variance, with the working shown.",
    heroDesc:
      "Enter numbers to get the standard deviation and variance, either for a sample (dividing by n − 1) or a whole population (dividing by n). Every step is shown: the mean, each value's difference from it, the squares, their sum and the final square root, so you can check homework or a report.",
    icon: "stacked_line_chart",
    category: "data",
    subject: "Your numbers",
    tags: ["standard deviation calculator", "variance", "sample standard deviation", "population standard deviation", "statistics homework"],
    related: ["statistics-calculator", "percentile-calculator", "average-calculator", "csv-analyzer"],
    faqs: [
      { q: "Why divide by n − 1 for a sample?", a: "A sample's values are, on average, closer to their own mean than to the true mean of the whole group, which makes the spread look smaller. Dividing by n − 1 (Bessel's correction) makes up for that." },
      { q: "What does the standard deviation tell me?", a: "How far values typically are from the mean, in the same units as the data. In roughly bell-shaped data, about two-thirds of values are within one standard deviation of the mean." },
    ],
  },
  {
    slug: "percentile-calculator",
    title: "Percentile Calculator",
    desc: "Any percentile, quartiles, IQR and P10–P99, plus a value's percentile rank.",
    heroDesc:
      "Find any percentile of a list of numbers, such as the 90th percentile of response times or exam scores, along with the quartiles, the IQR and a table from P10 to P99. Choose Excel's inclusive or exclusive method or nearest rank, and look up what percentile a particular value falls at.",
    icon: "percent",
    category: "data",
    subject: "Your numbers",
    tags: ["percentile calculator", "quartile", "iqr", "p95", "p99", "percentile rank", "percentile.inc"],
    related: ["statistics-calculator", "standard-deviation", "csv-analyzer", "average-calculator"],
    faqs: [
      { q: "Why do tools give different percentiles for the same data?", a: "There are several standard ways to interpolate between values. This tool offers the two Excel uses (PERCENTILE.INC, also NumPy's default, and PERCENTILE.EXC) and nearest rank, which always returns one of your values." },
      { q: "What is a percentile rank?", a: "The percentage of values below a given value, counting equal values as half. A score with a percentile rank of 80% is higher than about 80% of the others." },
    ],
  },
  {
    slug: "json-schema",
    title: "JSON Schema Generator",
    desc: "Infer a JSON Schema from sample data.",
    heroDesc:
      "Paste example JSON, such as one API response or a list of records, and get a JSON Schema that describes it: types, nested objects and arrays, required fields and formats like email, date-time and URI. With several examples, fields that some records lack become optional.",
    icon: "schema",
    category: "data",
    subject: "Your JSON",
    tags: ["json schema generator", "infer schema", "json schema", "validation", "openapi", "api contract"],
    related: ["json-to-typescript", "json-formatter", "json-viewer", "mock-json"],
    faqs: [
      { q: "How are required fields decided?", a: "A field is required if it appears in every example. Paste several records (as an array) for an accurate list, or turn on “Make every field required”." },
      { q: "Which version should I choose?", a: "2020-12 is the current standard and what OpenAPI 3.1 uses. Pick draft-07 for older validators and tools that don't support 2020-12 yet." },
      { q: "Is the schema complete?", a: "It describes what the examples show. Add limits like minimum, maxLength or enum values yourself where they matter." },
    ],
  },
  {
    slug: "csv-analyzer",
    title: "CSV Analyzer",
    desc: "Column types, statistics, distributions and outliers for any CSV.",
    heroDesc:
      "Open or paste a CSV file to get a profile of every column: its detected type, how many values are missing and unique, the most common values, and for numbers the range, mean, median, spread, outliers and a small distribution chart. A quick way to understand a dataset before working with it.",
    icon: "analytics",
    category: "data",
    subject: "Your file",
    tags: ["csv analyzer", "data profiling", "column statistics", "data types", "exploratory data analysis", "eda"],
    related: ["csv-studio", "csv-missing", "statistics-calculator", "csv-chart"],
    faqs: [
      { q: "How is a column's type decided?", a: "Every non-empty value must fit: all numbers make a number column (integer if there are no decimals), all dates a date column, and so on. One stray word makes it text, which often reveals a data entry problem." },
      { q: "How big a file can it handle?", a: "Tens of thousands of rows work well. Everything runs in your browser, so very large files depend on your device's memory." },
    ],
  },
  {
    slug: "csv-sort-filter",
    title: "Sort & Filter Data",
    desc: "Sort CSV by any column and filter rows instantly.",
    heroDesc:
      "Open a CSV file as a table, click any column heading to sort (numbers and dates sort properly, not alphabetically), search across every column, and add filters like “amount greater than 100” or “email is empty”. Download just the rows you're looking at.",
    icon: "filter_alt",
    category: "data",
    subject: "Your file",
    tags: ["sort csv", "filter csv", "csv viewer", "table", "search csv", "csv editor"],
    related: ["csv-studio", "csv-analyzer", "csv-duplicates", "csv-chart"],
    faqs: [
      { q: "Why does 10 sort after 9 here but not in a text editor?", a: "Numbers are compared as numbers and text with numbers inside naturally (item2 before item10), so the order is what you'd expect. Empty cells always go last." },
      { q: "Can I save the filtered rows?", a: "Yes. Download CSV saves exactly the rows that match your search and filters, in the current order." },
    ],
  },
  {
    slug: "csv-chart",
    title: "CSV Charts",
    desc: "Bar, line, histogram, scatter and pie charts from CSV.",
    heroDesc:
      "Paste or open a CSV file, pick the columns, and get a clean chart: bars of totals or averages per group, lines over time, a histogram of a number column, a scatter of two columns, or a pie of shares. Hover for exact values, see the numbers in a table, and download the chart as SVG or PNG.",
    icon: "bar_chart",
    category: "data",
    subject: "Your file",
    tags: ["csv chart", "chart maker", "bar chart", "line chart", "histogram", "scatter plot", "pie chart"],
    related: ["csv-studio", "csv-analyzer", "statistics-calculator", "csv-sort-filter"],
    faqs: [
      { q: "Which chart should I use?", a: "Bars to compare totals between groups, lines for change over time, a histogram to see how one number is spread, scatter to see if two numbers move together, and pie only for a few shares of one whole." },
      { q: "Why are some groups combined as “Other”?", a: "Too many bars or slices make a chart unreadable. The largest groups are kept (19 bars or 5 slices) and the rest are added together as Other." },
    ],
  },
  {
    slug: "json-viewer",
    title: "JSON Viewer",
    desc: "A collapsible tree view for large JSON documents.",
    heroDesc:
      "Paste or open a JSON file to browse it as a tree: expand and collapse objects and arrays, see item counts and value types at a glance, search keys and values, and click any value to copy its path. Large files open collapsed, so they stay fast.",
    icon: "account_tree",
    category: "data",
    subject: "Your JSON",
    tags: ["json viewer", "json tree", "json explorer", "large json", "collapsible json", "json path"],
    related: ["json-studio", "json-formatter", "json-path", "json-schema"],
    faqs: [
      { q: "How is this different from the JSON Formatter?", a: "The formatter rewrites the text with indentation. The viewer shows a tree you can fold, search and click through, which is easier for big API responses and data dumps." },
      { q: "What path do I get when I click a value?", a: "A JSONPath like $.orders[3].items[0].sku, which you can use in code or in the JSONPath Tester." },
    ],
  },
  {
    slug: "json-studio",
    title: "JSON Studio",
    desc: "Format, validate, explore and convert JSON in one place.",
    heroDesc:
      "One workspace for JSON: check it's valid and see exactly where it isn't, format or minify it, sort its keys, explore it as a tree, and convert it to CSV or YAML. Paste or open a file and switch between views without copying anything back and forth.",
    icon: "data_object",
    category: "data",
    subject: "Your JSON",
    tags: ["json studio", "json editor", "json tools", "json to yaml", "json to csv", "json validator"],
    related: ["json-viewer", "json-formatter", "json-schema", "csv-studio"],
    faqs: [
      { q: "Does converting to CSV work for nested JSON?", a: "CSV is flat, so each object becomes a row and nested objects or arrays are kept as JSON text in their cell. Flatten the JSON first with JSON Flatten for one column per nested field." },
      { q: "Is my JSON uploaded?", a: "No. Everything happens in your browser, so even sensitive API responses never leave your device." },
    ],
  },
  {
    slug: "csv-studio",
    title: "CSV Studio",
    desc: "Explore, profile, clean, chart and export tabular data.",
    heroDesc:
      "Open a CSV file once and do everything with it: browse it as a sortable, filterable table, profile every column, clean it up, chart it, and export the result as CSV, TSV, JSON or a Markdown table. Each step works on the same data, so a filter or a clean-up carries through to the chart and the export.",
    icon: "table_chart",
    category: "data",
    subject: "Your file",
    tags: ["csv studio", "csv editor", "data explorer", "spreadsheet alternative", "csv tool", "data cleaning"],
    related: ["csv-analyzer", "csv-sort-filter", "csv-chart", "csv-cleaner"],
    faqs: [
      { q: "Do changes in one tab affect the others?", a: "Yes. Cleaning changes the data every tab uses, and the table's search and filters decide which rows the chart and the export include." },
      { q: "Can it open Excel files?", a: "Save the sheet as CSV first (File → Save as → CSV). Tab-separated and semicolon-separated files open directly." },
    ],
  },
];
