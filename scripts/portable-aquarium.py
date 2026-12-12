"""Compatibility entrypoint for the canonical offline aquarium laboratory."""
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from aquatic_core.laboratory import *  # noqa: F401,F403

if __name__ == "__main__":
    main()
