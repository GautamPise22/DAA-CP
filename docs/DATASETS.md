# Datasets and provenance
## NASA HTTP
[Internet Traffic Archive description](https://ita.ee.lbl.gov/html/contrib/NASA-HTTP.html). The two original traces contain roughly 3.46 million requests from July and August 1995. Respect the archive's restriction to general traffic pattern analysis. Gaps exist in the source; do not infer activity in missing intervals.

Acquisition:
```sh
python scripts/download_datasets.py --dataset nasa --limit 10000
python scripts/preprocess.py NASA_access_log_Jul95.first-10000.log --limit 10000
```
Omit --limit to download the full compressed trace; preprocessing remains bounded by configuration. Downloader streams gzip content for prefix subsets, validates a log record, stores provenance and SHA-256, reports progress, and validates gzip CRC for full downloads. Downloads above 512 MB are rejected. Sources fail explicitly; a GitHub mirror is attempted if the primary is unavailable. A mirror URL is not assumed to work until validation succeeds.

## BMS-WebView-1
[SPMF dataset catalog](https://www.philippe-fournier-viger.com/spmf/index.php?link=datasets.php). Use its integer itemset representation for independent mining experiments. Sequence format with -1/-2 delimiters is accepted and flattened to session itemsets; order is not used for itemset mining.
```sh
python scripts/download_datasets.py --dataset bms --limit 10000
python scripts/preprocess.py BMS1_itemset.txt.first-10000.txt --transactions
```
Transaction-only datasets support mining, sampling, coverage and mining benchmarks. They have no HTTP request or navigation analytics; those endpoints reject incompatible data.

## Manual placement
Put .log, .txt, or .gz files in datasets/raw/ or upload in Datasets. Choose the format before preprocessing. Each import creates a new immutable dataset ID. Raw files and processed records are excluded from Git. Never infer response latency, browser, geography or attack labels from these access logs.

## Real subset validated in this workspace
NASA first 10,000 raw lines, downloaded directly from the archive. SHA-256: 5b9ff95e5c07dc6f3c11f08116fc2f87088a991647e4adf1e775487063fb5d21. Preprocessing preserves 9,978 parsed requests and reports 22 malformed lines; behavioral filtering yields 971 sessions. This prefix is not a representative random sample of a full month.

BMS first 10,000 transactions were also acquired and imported. The originally proposed download endpoint returned HTTP 300; the downloader was corrected to the catalog's current [itemset file](https://www.philippe-fournier-viger.com/spmf/publicdatasets/BMS1_itemset_mining.txt). SHA-256: ef764de7eef2c4fefd5ed68ff2051fb25186f653ef88b7e54425d45b5619661c.

## Interpreting the processed NASA subset
The saved preprocessing report records 933 anonymized hosts, 817 endpoints and 5,525 parsed requests excluded from behavioral analysis. The remaining 4,453 requests form 971 approximate sessions. All 9,978 valid requests remain available for traffic analytics. The default static-extension set is heuristic: .xbm and .mpg resources can remain in behavioral sessions. See [limitations](LIMITATIONS.md) and [report results](PROJECT_REPORT.md).
