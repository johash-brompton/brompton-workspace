# BS-4055 Battery Passport Attributes v2: sheet summary

> **Source**: `_source/passport-attributes-v2.xlsx` ("Battery Passport Attributes v2 DT.xlsx", attached 2026-11-17T17:30:54Z) | **Read on**: 2026-11-26 | **Read with**: Python standard library (zipfile + XML); openpyxl not installed. Scratch scripts in `_tools/`.
> **Sheet used**: `Passport Attributes v2.0` (header row 2, attribute rows 3-94, 92 rows). Other sheets: `Cover` (empty), `Disclaimer`, `Instructions`, `Maximum permitted battery power` (the BatteryPass-Ready longlist banner, rows 2-99; sheet name looks like a rename accident), `Technical references`, `Change log_v2.0`. These look like the upstream BatteryPass-Ready longlist and were not counted.

## Column headers (row 2)

| Col | Header |
| :-- | :-- |
| A | # |
| B | LMT |
| C | Attribute |
| D | Applicable? |
| E | Stored in |
| F | Attribute owner(s) |
| G | Greenway CAN ID |
| H | Status |
| I | Comment |
| J | Static vs Dymanic |
| K | Understanding |
| L | Unit or sign |
| M | Data format |
| N | Access group |
| O | Update requirement for dynamic data, or, where defined |
| P | Model vs Individual |
| Q | Greenway comment |
| R | Date required |

Row 1 holds only `D1` = "BBL Specific". The task text said "column E Stored in" and "column N access group": both confirmed (E2 "Stored in", N2 "Access group"). No column holds the epic prose value "SharePoint to BDAM": column E only ever contains `CSI`, `EDI` or blank.

## Counts

Attribute rows: **92** (rows 3-94). The `#` column (A) is numbered 1-92 and equals row minus 2, except `A37` (attribute 35, "Carbon footprint performance class") which holds a single space; no other number is missing or duplicated.

### Stored in (column E)

| Value | Count |
| :-- | --: |
| CSI | 74 |
| EDI | 17 |
| (blank) | 1 |
| **Total** | **92** |

### Access group (column N), as typed (case-sensitive)

| Value | Count |
| :-- | --: |
| Public | 60 |
| Persons with a legitimate interest | 25 |
| Notified bodies, market surveillance authorities and the Commission | 5 |
| public | 2 |
| **Total** | **92** |

### Access group (column N), normalised

| Value | Count |
| :-- | --: |
| Public | 62 |
| Legit | 25 |
| Authority | 5 |
| **Total** | **92** |

### Model vs Individual (column P)

| Value | Count |
| :-- | --: |
| Model | 65 |
| Individual | 26 |
| (blank) | 1 |
| **Total** | **92** |

### Static vs Dynamic (column J, header typo "Dymanic")

| Value | Count |
| :-- | --: |
| Static | 75 |
| Dynamic | 17 |
| **Total** | **92** |

### Status (column H)

| Value | Count |
| :-- | --: |
| Ready for dev | 68 |
| In dev | 19 |
| (blank) | 3 |
| Duplicate | 2 |
| **Total** | **92** |

### Stored in x normalised access group

| Value | Count |
| :-- | --: |
| CSI / Public | 60 |
| EDI / Legit | 15 |
| CSI / Legit | 10 |
| CSI / Authority | 4 |
| EDI / Public | 2 |
| (blank) / Authority | 1 |
| **Total** | **92** |

### Stored in x Model vs Individual

| Value | Count |
| :-- | --: |
| CSI / Model | 65 |
| EDI / Individual | 17 |
| CSI / Individual | 8 |
| CSI / (blank) | 1 |
| (blank) / Individual | 1 |
| **Total** | **92** |

Per-model vs per-battery: column P ("Model vs Individual") says **Model** for 65 attributes, **Individual** for 26 and is blank for 1 (row 11, attribute 9 "Content specification Ids"). All 17 EDI attributes are Individual; 8 CSI attributes are Individual too. Column J gives Static 75 and Dynamic 17.

## Mismatches with the epic

| Epic says | Sheet says (cell evidence) | Result |
| :-- | :-- | :-- |
| 92 attributes | 92 rows 3-94 on `Passport Attributes v2.0` | Match |
| Epic table: 62 CSI | Column E: CSI 74, EDI 17, blank 1 | Mismatch: the table figure does not match the sheet; 62 is the Public access count, not a CSI count |
| Epic prose: "74 in CSI and 17 in EDI" | CSI 74, EDI 17 (74 + 17 = 91), plus one blank cell E15 (attribute 13 "Third party service provider") = 92 | Match, but the prose leaves one attribute with no store (E15 is blank) |
| Access split 62 / 25 / 5 | Public 62, Legitimate interest 25, Authority 5 (after normalising case) | Match. Two rows are typed lowercase `public` (N20 attribute 18, N77 attribute 75), so a case-sensitive filter finds only 60 Public; a code mapping must lower-case this column. |

Other data-quality notes: two rows have Status `Duplicate` (rows 7 and 8, attributes 5 and 6, "Unique battery passport identifier" and "Unique battery identifier"); attributes 13, 60 and 86 have a blank Status; column R "Date required" mixes Excel serial numbers (46436 = 2027-02-18 for 65 rows, 46983, 46617, 48809), the text "Voluntary" (10), "N/A" (1) and blanks (2).

## Attributes by access group (`#`, name, Stored in, row)

### Public (62)

- #1 DPP Schema version [CSI, Model, row 3]
- #2 DPP Status [CSI, Individual, row 4]
- #3 DPP Granularity [CSI, Model, row 5]
- #4 Date-time of latest update of DPP [EDI, Individual, row 6]
- #5 Unique battery passport identifier / unique DPP identifier [EDI, Individual, row 7]
- #6 Unique battery identifier / unique product identifier [CSI, Individual, row 8]
- #9 Content specification Ids [CSI, -, row 11]
- #10 Battery model identifier [CSI, Model, row 12]
- #11 Battery serial number [CSI, Individual, row 13]
- #14 Economic operator information [CSI, Individual, row 16]
- #15 Manufacturer information [CSI, Model, row 17]
- #16 Manufacturing place [CSI, Model, row 18]
- #17 Manufacturing date [CSI, Individual, row 19]
- #18 Date of putting the battery into service [CSI, Individual, row 20]
- #19 Warranty period of the battery [CSI, Individual, row 21]
- #20 Battery category [CSI, Model, row 22]
- #21 Battery mass [CSI, Model, row 23]
- #23 Separate collection symbol [CSI, Model, row 25]
- #24 Symbols for cadmium and lead [CSI, Model, row 26]
- #25 Carbon footprint label [CSI, Model, row 27]
- #26 Extinguishing agent [CSI, Model, row 28]
- #27 Meaning of labels and symbols [CSI, Model, row 29]
- #28 EU declaration of conformity [CSI, Model, row 30]
- #30 Battery carbon footprint per Functional Unit [CSI, Model, row 32]
- #31 Contribution of raw material acquisition and pre-processing lifecycle stage [CSI, Model, row 33]
- #32 Contribution of main product production lifecycle stage [CSI, Model, row 34]
- #33 Contribution of distribution lifecycle stage [CSI, Model, row 35]
- #34 Contribution of end of life and recycling lifecycle stage [CSI, Model, row 36]
- #35 Carbon footprint performance class [CSI, Model, row 37]
- #36 Web link to public carbon footprint study [CSI, Model, row 38]
- #37 Absolute battery carbon footprint [CSI, Model, row 39]
- #38 Information of due diligence report [CSI, Model, row 40]
- #39 Third party assurances of recognised schemes [CSI, Model, row 41]
- #40 Supply chain indices [CSI, Model, row 42]
- #41 Battery chemistry [CSI, Model, row 43]
- #42 Critical raw materials [CSI, Model, row 44]
- #44 Hazardous substances and their impact [CSI, Model, row 46]
- #49 Nickel recycled content share [CSI, Model, row 51]
- #50 Cobalt recycled content share [CSI, Model, row 52]
- #51 Lithium recycled content share [CSI, Model, row 53]
- #52 Lead recycled content share [CSI, Model, row 54]
- #53 Renewable content share [CSI, Model, row 55]
- #54 Information on the role of end-users in contributing to waste prevention [CSI, Model, row 56]
- #55 Information on the role of end-users in contributing to the separate collection of waste batteries [CSI, Model, row 57]
- #56 Information on battery collection, preparation for second life and on treatment at end of life [CSI, Model, row 58]
- #57 Rated capacity [CSI, Model, row 59]
- #60 Certified usable battery energy [CSI, Model, row 62]
- #64 Minimum voltage [CSI, Model, row 66]
- #65 Maximum voltage [CSI, Model, row 67]
- #66 Nominal voltage [CSI, Model, row 68]
- #67 Original power capability [CSI, Model, row 69]
- #70 Maximum permitted battery power [CSI, Model, row 72]
- #71 Initial round trip energy efficiency [CSI, Model, row 73]
- #72 Round trip energy efficiency at 50% of cycle life [CSI, Model, row 74]
- #75 Initial self-discharge rate [CSI, Model, row 77]
- #78 Initial internal resistance of battery cell and pack (module recommended) [CSI, Model, row 80]
- #82 Expected lifetime - Number of charge-discharge cycles [CSI, Model, row 84]
- #84 Cycle-life reference test [CSI, Model, row 86]
- #85 C-rate of relevant cycle-life test [CSI, Model, row 87]
- #86 Capacity threshold for exhaustion [CSI, Model, row 88]
- #88 Temperature range idle state, lower boundary [CSI, Model, row 90]
- #89 Temperature range idle state, upper boundary [CSI, Model, row 91]

### Persons with a legitimate interest (25)

- #22 Battery status [EDI, Individual, row 24]
- #43 Materials used in cathode, anode and electrolyte [CSI, Model, row 45]
- #45 Dismantling information: Manuals for the removal and the disassembly of the battery pack [CSI, Model, row 47]
- #46 Part numbers for components [CSI, Model, row 48]
- #47 Information on sources of spare parts [CSI, Model, row 49]
- #48 Safety measures [CSI, Model, row 50]
- #58 Remaining capacity [EDI, Individual, row 60]
- #59 Capacity fade [CSI, Model, row 61]
- #61 Remaining usable battery energy [EDI, Individual, row 63]
- #62 State of certified energy (SOCE) [EDI, Individual, row 64]
- #63 State of Charge (SoC) [EDI, Individual, row 65]
- #68 Remaining power capability [EDI, Individual, row 70]
- #69 Power fade [CSI, Model, row 71]
- #73 Remaining round trip energy efficiency [EDI, Individual, row 75]
- #74 Energy round trip efficiency fade [CSI, Model, row 76]
- #76 Current self-discharge rate [EDI, Individual, row 78]
- #77 Evolution of self-discharge rates [EDI, Individual, row 79]
- #79 Internal resistance increase of pack (cell and module recommended) [CSI, Model, row 81]
- #80 Present internal resistance of pack [EDI, Individual, row 82]
- #81 Expected lifetime in calendar years [CSI, Model, row 83]
- #83 Number of full charging and discharging cycles [EDI, Individual, row 85]
- #87 Temperature information [EDI, Individual, row 89]
- #90 Number of deep discharge events [EDI, Individual, row 92]
- #91 Number of overcharge events [EDI, Individual, row 93]
- #92 Information on accidents [EDI, Individual, row 94]

### Notified bodies, market surveillance authorities and the Commission (5)

- #7 Unique economic operator identifier [CSI, Individual, row 9]
- #8 Unique facility identifier [CSI, Model, row 10]
- #12 Unique manufacturer identifier [CSI, Model, row 14]
- #13 Third party service provider [(blank), Individual, row 15]
- #29 Results of test reports proving compliance [CSI, Model, row 31]
