
const NOMINATIM_URL = "https://nominatim.openstreetmap.org/search";

const delay = (ms) =>
    new Promise(resolve => setTimeout(resolve, ms));

let lastGeocodingRequest = 0;

const waitForGeocodingSlot = async () => {
    const waitTime = Math.max(
        0,
        1100 - (Date.now() - lastGeocodingRequest)
    );

    if (waitTime > 0) {
        await delay(waitTime);
    }

    lastGeocodingRequest = Date.now();
};

const searchNominatim = async (searchText) => {
    await waitForGeocodingSlot();

    const url = new URL(NOMINATIM_URL);

    url.searchParams.set("q", searchText);
    url.searchParams.set("format", "jsonv2");
    url.searchParams.set("limit", "3");
    url.searchParams.set("countrycodes", "in");

    const response = await fetch(url, {
        headers: {
            "User-Agent":
                `AgriFarm-Backend/1.0 (${process.env.GEOCODING_CONTACT_EMAIL})`
        },
        signal: AbortSignal.timeout(15000)
    });

    if (!response.ok) {
        throw new Error(`Nominatim HTTP ${response.status}`);
    }

    return response.json();
};

export const getMandiCoordinates = async (
    mandiName,
    districtName,
    stateName
) => {
    const cleanMandiName = mandiName
        .replace(/\([^)]*\)/g, "")
        .replace(/\b(APMC|Mandi|Uzhavar Sandhai)\b/gi, "")
        .replace(/\s+/g, " ")
        .trim();

    const searches = [
        {
            query: `${mandiName}, ${districtName}, ${stateName}, India`,
            accuracy: "exact"
        },
        {
            query: `${cleanMandiName}, ${districtName}, ${stateName}, India`,
            accuracy: "approximate"
        },
        {
            query: `${districtName}, ${stateName}, India`,
            accuracy: "approximate"
        }
    ];

    for (const search of searches) {
        try {
            console.log("Geocoding search:", search.query);

            const results = await searchNominatim(search.query);

            if (!results.length) {
                console.log("No result:", search.query);
                continue;
            }

            // Prefer a result matching the requested market/town name.
            const expectedName = cleanMandiName.toLowerCase();

            const matchedResult =
                results.find(result =>
                    result.name?.toLowerCase() === expectedName
                ) || results[0];

            console.log("Geocoding match:", {
                name: matchedResult.name,
                displayName: matchedResult.display_name,
                accuracy: search.accuracy
            });

            return {
                latitude: Number(matchedResult.lat),
                longitude: Number(matchedResult.lon),
                accuracy: search.accuracy,
                matchedName: matchedResult.name,
                displayName: matchedResult.display_name
            };

        } catch (error) {
            console.error(
                "Geocoding search failed:",
                search.query,
                error.message
            );
        }
    }

    return null;
};
