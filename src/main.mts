import fetch from "node-fetch";
import { ContractTag, ITagService } from "atq-types";

const SUBGRAPH_URLS: Record<string, { decentralized: string }> = {
  // All endpoints below correspond to the official Morpho's subgraph deployments on https://docs.morpho.org/tools/offchain/subgraphs/#subgraph-deployments

  // Ethereum Mainnet
  "1": {
    decentralized:
      "https://gateway-arbitrum.network.thegraph.com/api/[api-key]/deployments/id/QmcMA5jZGTPuNrg7Zx6bE8jXXVTR31sLk5EdvEm6zxj29e",
  },
  // Arbitrum One
  "42161": {
    decentralized:
      "https://gateway-arbitrum.network.thegraph.com/api/[api-key]/deployments/id/QmVNVjqgcp5GPKjRTTYd4wrfNrfdEsYxq1stkz29VSo4Q6",
  },
  // Corn
  "21000000": {
    decentralized:
      "https://gateway-arbitrum.network.thegraph.com/api/[api-key]/deployments/id/QmQ7dXF3aHCUdSJq3W69CSbFMjss7mQrACFZ9qtFf79QUq",
  },
  // Base
  "8453": {
    decentralized:
      "https://gateway-arbitrum.network.thegraph.com/api/[api-key]/deployments/id/QmWSfh5qnidd1tBd6FY6eDvbSQUPTNhNG7o8CUGenvbaht",
  },
  // Fraxtal
  "252": {
    decentralized:
      "https://gateway-arbitrum.network.thegraph.com/api/[api-key]/deployments/id/QmcfXELh244xGSSrCSzP4mvzSaafGkbbGcwiXLFQoqYgSy",
  },
  // Hemi
  "43111": {
    decentralized:
      "https://gateway-arbitrum.network.thegraph.com/api/[api-key]/deployments/id/QmXzxR3XMVV1ScDLRLcYMc9mpaMZAP3XJVuVpFqngP4eWL",
  },
  // Ink
  "57073": {
    decentralized:
      "https://gateway-arbitrum.network.thegraph.com/api/[api-key]/deployments/id/QmZFohnzrsQAkpS7kF4m7mo3ysxgnPWgAMTKfUhEb74xrx",
  },
  // Mode
  "34443": {
    decentralized:
      "https://gateway-arbitrum.network.thegraph.com/api/[api-key]/deployments/id/QmR2cftw2PjPfUz6E1ojiXRaY1FDo3RWejappdejG8wekG",
  },
  // Scroll
  "534352": {
    decentralized:
      "https://gateway-arbitrum.network.thegraph.com/api/[api-key]/deployments/id/QmREVat6P18VTnEz41aFQpJd2Qksx8jmJC4HsqTuVocDQo",
  },
  // Sonic
  "146": {
    decentralized:
      "https://gateway-arbitrum.network.thegraph.com/api/[api-key]/deployments/id/QmXDB4brHUffXYASTcy3LaBgyf78nPW7bzV7kUfhABpsMv",
  }
};

interface UnderlyingToken {
  name: string;
  symbol: string;
}

interface Vault {
  id: string;
  name: string;
  symbol: string;
  version: string;
  asset: UnderlyingToken;
}

interface GraphQLData {
  metaMorphos: Vault[];
}

interface GraphQLResponse {
  data?: GraphQLData;
  errors?: { message: string }[];
}

// defining headers for query
const headers: Record<string, string> = {
  "Content-Type": "application/json",
  Accept: "application/json",
};

const GET_VAULTS_QUERY = `
  query GetVaults($lastId: Bytes!) {
    metaMorphos(
      first: 1000,
      orderBy: id,
      orderDirection: asc,
      where: { id_gt: $lastId }
    ) {
      id
      name
      symbol
      version
      asset {
        name
        symbol
      }
    }
  }
`;

function isError(e: unknown): e is Error {
  return (
    typeof e === "object" &&
    e !== null &&
    "message" in e &&
    typeof (e as Error).message === "string"
  );
}

const camelCaseToSpaced = (input: string): string => {
  // This regular expression finds all occurrences where a lowercase letter or a number is directly followed by an uppercase letter and inserts a space between them.
  return input.replace(/([a-z0-9])([A-Z])/g, "$1 $2");
};

async function fetchData(
  subgraphUrl: string,
  lastId: string
): Promise<Vault[]> {
  const response = await fetch(subgraphUrl, {
    method: "POST",
    headers,
    body: JSON.stringify({
      query: GET_VAULTS_QUERY,
      variables: { lastId },
    }),
  });

  if (!response.ok) {
    throw new Error(`HTTP error: ${response.status}`);
  }

  const result = (await response.json()) as GraphQLResponse;
  if (result.errors) {
    console.error(`GraphQL query failed with ${result.errors.length} error(s)`);
    throw new Error(
      "GraphQL query failed - check network connectivity and API key"
    );
  }
  if (!result.data || !result.data.metaMorphos) {
    throw new Error("No vaults data found.");
  }
  return result.data.metaMorphos;
}

function prepareUrl(chainId: string, apiKey: string): string {
  const urls = SUBGRAPH_URLS[chainId];
  if (!urls || isNaN(Number(chainId))) {
    const supportedChainIds = Object.keys(SUBGRAPH_URLS).join(", ");

    throw new Error(
      `Unsupported or invalid Chain ID provided: ${chainId}. Only the following values are accepted: ${supportedChainIds}`
    );
  }
  return urls.decentralized.replace("[api-key]", encodeURIComponent(apiKey));
}

function truncateString(text: string, maxLength: number) {
  if (text.length > maxLength) {
    return text.substring(0, maxLength - 3) + "..."; // Subtract 3 for the ellipsis
  }
  return text;
}

function containsHtmlOrMarkdown(text: string): boolean {
  // Enhanced security validation
  const patterns = [
    /<[^>]+>/, // HTML tags
    /javascript:/i, // JavaScript protocol
    /data:/i, // Data protocol
    /vbscript:/i, // VBScript protocol
    /on\w+\s*=/i, // Event handlers (onclick, onload, etc.)
    /<script/i, // Script tags
    /&\w+;/, // HTML entities
    /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/, // Control characters
  ];

  return patterns.some((pattern) => pattern.test(text));
}

function isValidAddress(address: string): boolean {
  // Ethereum address validation: 42 chars, starts with 0x, hex only
  return /^0x[a-fA-F0-9]{40}$/.test(address);
}

// Local helper function used by returnTags
function transformVaultsToTags(
  chainId: string,
  vaults: Vault[]
): ContractTag[] {
  const validVaults: Vault[] = [];

  vaults.forEach((vault) => {
    const vaultNameInvalid =
      containsHtmlOrMarkdown(vault.name) || !vault.name;

    const vaultSymbolInvalid =
      containsHtmlOrMarkdown(vault.symbol) || !vault.symbol;

    const vaultVersionInvalid =
      containsHtmlOrMarkdown(vault.version) || !vault.version;

    const addressInvalid = !isValidAddress(vault.id);

    const underlyingInvalid =
      !vault.asset||
      containsHtmlOrMarkdown(vault.asset.symbol) ||
      containsHtmlOrMarkdown(vault.asset.name) ||
      !vault.asset.symbol ||
      !vault.asset.name;

    if (
      vaultNameInvalid ||
      vaultSymbolInvalid ||
      vaultVersionInvalid ||
      addressInvalid ||
      underlyingInvalid
    ) {
      console.log(
        `Vault rejected due to invalid content. Vault ID: ${vault.id?.substring(
          0,
          10
        )}...`
      );
    } else {
      validVaults.push(vault);
    }
  });

  return validVaults.map((vault) => {
    // Public Name Tag must be at most 50 characters; we reserve 6 chars for " Vault" and 5 chars for " v${vault.version}"
    const maxSymbolsLength = 39;
    const truncatedSymbol = truncateString(vault.symbol, maxSymbolsLength);
    const vaultName:string = vault.name

  
    return {
      "Contract Address": `eip155:${chainId}:${vault.id}`,
      "Public Name Tag": `${truncatedSymbol} v${vault.version} Vault`,
      "Project Name": "Morpho Blue",
      "UI/Website Link": "https://morpho.org/",
      "Public Note":  `A Metamorpho vault named ${vaultName.indexOf("Vault") !== -1 ? `${vaultName}`: `${vaultName} Vault`} (symbol: ${vault.symbol}) on Morpho Blue with ${vault.asset.name} token (symbol: ${vault.asset.symbol}) as underlying asset.`
    };
  });
  
}

// The main logic for this module
class TagService implements ITagService {
  // Using an arrow function for returnTags
  returnTags = async (
    chainId: string,
    apiKey: string
  ): Promise<ContractTag[]> => {
    // For Bytes-based IDs we must start with a valid minimal value (zero address)
    let lastId: string = "0x0000000000000000000000000000000000000000";
    let allTags: ContractTag[] = [];
    let isMore = true;

    const url = prepareUrl(chainId, apiKey);

    while (isMore) {
      try {
        const vaults = await fetchData(url, lastId);
        allTags.push(...transformVaultsToTags(chainId, vaults));

        isMore = vaults.length === 1000;
        if (isMore) {
          lastId = vaults[vaults.length - 1].id;
        }
      } catch (error) {
        if (isError(error)) {
          console.error(`An error occurred: ${error.message}`);
          throw new Error(`Failed fetching data: ${error}`); // Propagate a new error with more context
        } else {
          console.error("An unknown error occurred.");
          throw new Error(
            "An unknown error occurred during fetch operation."
          ); // Throw with a generic error message if the error type is unknown
        }
      }
    }
    return allTags;
  };
}

// Creating an instance of TagService
const tagService = new TagService();

// Exporting the returnTags method directly
export const returnTags = tagService.returnTags;
