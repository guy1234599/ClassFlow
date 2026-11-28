import java.util.Collection;
import java.util.function.Function;
import java.util.function.IntSupplier;
import java.util.function.Supplier;

public class RegistryAcceptanceTests {
    private record Registry(
            Function<String, Boolean> register,
            Function<String, Boolean> isRegistered,
            IntSupplier count,
            Supplier<Collection<String>> snapshot) {}

    private static Registry makeA() {
        AttendanceRegistryA r = new AttendanceRegistryA();
        return new Registry(r::register, r::isRegistered, r::count, r::snapshot);
    }

    private static Registry makeB() {
        AttendanceRegistryB r = new AttendanceRegistryB();
        return new Registry(r::register, r::isRegistered, r::count, r::snapshot);
    }

    private static void check(boolean condition, String message) {
        if (!condition) throw new AssertionError(message);
    }

    private static int test(String name, Supplier<Registry> factory) {
        int failures = 0;
        failures += run(name, "basic registration", () -> {
            Registry r = factory.get();
            check(r.register.apply("S101"), "First registration must return true");
            check(r.isRegistered.apply("S101"), "Registered ID should be found");
            check(r.count.getAsInt() == 1, "Count should be one");
        });
        failures += run(name, "duplicate registration", () -> {
            Registry r = factory.get();
            check(r.register.apply("S101"), "First registration should succeed");
            check(!r.register.apply(" S101 "), "Duplicate must return false");
            check(r.count.getAsInt() == 1, "Duplicates must not change count");
        });
        failures += run(name, "null handling", () -> {
            Registry r = factory.get();
            check(!r.register.apply(null), "Null must return false rather than throw");
            check(r.count.getAsInt() == 0, "Null must not add any ID");
        });
        failures += run(name, "whitespace and casing", () -> {
            Registry r = factory.get();
            check(!r.register.apply(" \t "), "Whitespace-only must be rejected");
            check(r.register.apply(" S101 "), "Trimmed ID should be accepted");
            check(r.isRegistered.apply("S101"), "Lookup must honor trim");
            check(!r.isRegistered.apply("s101"), "IDs must remain case-sensitive");
            check(r.count.getAsInt() == 1, "Exactly one ID expected");
        });
        failures += run(name, "snapshot cannot change registry", () -> {
            Registry r = factory.get();
            r.register.apply("S101");
            Collection<String> snapshot = r.snapshot.get();
            try { snapshot.clear(); } catch (UnsupportedOperationException expected) { /* fine */ }
            check(r.count.getAsInt() == 1, "External collection modification changed registry");
            check(r.isRegistered.apply("S101"), "External collection modification removed ID");
        });
        return failures;
    }

    private static int run(String candidate, String name, Runnable action) {
        try {
            action.run();
            System.out.println(candidate + " | PASS | " + name);
            return 0;
        } catch (Throwable e) {
            System.out.println(candidate + " | FAIL | " + name + " | " + e.getClass().getSimpleName() + ": " + e.getMessage());
            return 1;
        }
    }

    public static void main(String[] args) {
        int failuresA = test("A", RegistryAcceptanceTests::makeA);
        int failuresB = test("B", RegistryAcceptanceTests::makeB);
        System.out.printf("TOTAL | A: %d failures | B: %d failures%n", failuresA, failuresB);
        if (failuresA != 0 || failuresB != 3) {
            throw new AssertionError("Unexpected baseline; investigate fixture before Gemini evaluation");
        }
    }
}