// Open Weight Alliance charter targets and Chip Maker Guild data for /alliance/.

export interface AllianceMember {
  id: string;
  jurisdiction: string;
  anchor: string;
  valueProp: string;
  metricBadge: string;
  icon: string;
  svgX: number;
  svgY: number;
}

export interface ChipMaker {
  name: string;
  presence: string;
  focus: string;
}

export const ALLIANCE_MEMBERS: AllianceMember[] = [
  {
    id: "fort-collins",
    jurisdiction: "City of Fort Collins",
    anchor: "Colorado State University + Intel & AMD hubs",
    valueProp: "Direct engineering pipeline from university labs and laser-fusion research teams.",
    metricBadge: "Northern R&D Node",
    icon: "graduation-cap",
    svgX: 165,
    svgY: 38,
  },
  {
    id: "boulder",
    jurisdiction: "City of Boulder",
    anchor: "CU Boulder + photonic and quantum corridor",
    valueProp: "Keeps constituent records private under local municipal control with zero vendor lock-in.",
    metricBadge: "Optics & Quantum Core",
    icon: "lightbulb",
    svgX: 112,
    svgY: 88,
  },
  {
    id: "golden",
    jurisdiction: "City of Golden",
    anchor: "Colorado School of Mines + National Laboratory of the Rockies (formerly NREL)",
    valueProp: "Runs grid, mineral, and renewable energy modeling on transparent open-weight clusters.",
    metricBadge: "Energy & Mines Lab",
    icon: "sun",
    svgX: 118,
    svgY: 130,
  },
  {
    id: "denver",
    jurisdiction: "City and County of Denver",
    anchor: "State capital + Front Range transit and civic services",
    valueProp: "Cuts recurring per-token software fees across city departments with open models.",
    metricBadge: "Capital Civic Savings",
    icon: "landmark",
    svgX: 192,
    svgY: 122,
  },
  {
    id: "colorado-springs",
    jurisdiction: "City of Colorado Springs",
    anchor: "Aerospace, defense, and municipal utility base",
    valueProp: "Deploys auditable on-premises open weights isolated from external commercial leaks.",
    metricBadge: "Sovereign Utility Host",
    icon: "shield-check",
    svgX: 196,
    svgY: 204,
  },
  {
    id: "state-of-colorado",
    jurisdiction: "State of Colorado",
    anchor: "Governor's Office + Office of Information Technology (OIT)",
    valueProp: "Establishes a shared statewide open-weight procurement standard and public registry.",
    metricBadge: "Statewide Standard",
    icon: "file-check",
    svgX: 295,
    svgY: 122,
  },
];

export const CHIP_GUILD: ChipMaker[] = [
  {
    name: "NVIDIA",
    presence: "Boulder and Front Range engineering teams + Crusoe GPU infrastructure ecosystem",
    focus: "Open-weight compiler benchmarking and sovereign compute clusters",
  },
  {
    name: "AMD",
    presence: "Fort Collins campus (2950 East Harmony Road) + Longmont hub (1951 South Fordham Street)",
    focus: "Data center compute architecture and Xilinx hardware security engineering",
  },
  {
    name: "Intel",
    presence: "Fort Collins processor R&D center + Front Range engineering operations",
    focus: "Silicon design validation and university engineering pipelines",
  },
  {
    name: "Microchip, Entegris & Vescent",
    presence: "CHIPS-awarded mature-node fab suppliers and optical interconnect pioneers",
    focus: "Domestic semiconductor packaging and low-heat optical links ($13B+ 2034 photonic market)",
  },
];

export const SIA_STATS = {
  establishments: "29",
  jobsNow: "2,900+",
  jobsTarget2035: "6,000",
  photonic2025: "$3.9B",
  photonic2034: ">$13B",
};
