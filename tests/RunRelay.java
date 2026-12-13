import ir.khatatash.Relay;
import java.nio.file.*;

public class RunRelay {
    public static void main(String[] args) throws Exception {
        Path dir = Paths.get(args[0]);
        Relay r = new Relay(name -> Files.readAllBytes(dir.resolve(name)));
        r.start(8100);
        System.out.println("relay " + r.port);
        Thread.sleep(Long.MAX_VALUE);
    }
}
